// src/config/db.js
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../ems.db');
console.log(`[DB] Initializing SQLite database at: ${dbPath}`);

let db;
try {
  db = new Database(dbPath, {
    verbose: console.log,  // Logs every SQL query – very useful during dev/debug
  });

  // Enable Write-Ahead Logging (critical for concurrency)
  const walResult = db.pragma('journal_mode = WAL', { simple: true });
  console.log(`[DB] journal_mode set to: ${walResult}`);

  // Verify it actually took effect
  const currentMode = db.pragma('journal_mode', { simple: true });
  console.log(`[DB] Current journal_mode (verified): ${currentMode}`);

  if (currentMode !== 'wal') {
    console.warn(
      `[DB] WARNING: WAL mode did NOT activate (got "${currentMode}"). ` +
      'This can cause blocking during writes. Delete ems.db and restart the server.'
    );
  }

  // Prevent indefinite blocking when DB is locked
  db.pragma('busy_timeout = 5000');  // 5 seconds max wait → then throw SQLITE_BUSY

  // Enforce foreign keys
  db.pragma('foreign_keys = ON');

  // Full schema – includes new tables for bookings, attendance, expectations
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin', 'superadmin')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      total_capacity INTEGER NOT NULL,
      remaining_capacity INTEGER NOT NULL,
      price_cents INTEGER NOT NULL,
      location TEXT,
      date DATETIME NOT NULL,
      version INTEGER DEFAULT 0,
      status TEXT DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'past', 'cancelled')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      purchased_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      space_type TEXT NOT NULL CHECK(space_type IN ('seminar', 'vendor_booth', 'workshop', 'other')),
      booked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'cancelled'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY,
      ticket_id INTEGER REFERENCES tickets(id),
      booking_id INTEGER REFERENCES bookings(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      event_id INTEGER NOT NULL REFERENCES events(id),
      scanned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(ticket_id, booking_id) -- prevent double scans
    );

    CREATE TABLE IF NOT EXISTS expectations (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      event_id INTEGER NOT NULL REFERENCES events(id),
      expectation_text TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      ticket_id INTEGER REFERENCES tickets(id),
      amount_cents INTEGER NOT NULL,
      status TEXT CHECK(status IN ('completed', 'failed')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS idempotency_log (
      idempotency_key TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      endpoint TEXT NOT NULL,
      response_status INTEGER NOT NULL,
      response_body TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      PRIMARY KEY (idempotency_key, user_id)
    );

    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      quantity_changed INTEGER NOT NULL,
      previous_capacity INTEGER NOT NULL,
      new_capacity INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log('[DB] All tables created/verified');

  // Seed example events (only if table is empty)
  const eventCount = db.prepare('SELECT COUNT(*) as c FROM events').get().c;
  if (eventCount === 0) {
    db.prepare(`
      INSERT INTO events (name, description, total_capacity, remaining_capacity, price_cents, location, date, status) 
      VALUES 
        ('Taylor Swift World Tour 2026', 'Global pop concert tour', 85000, 85000, 24900, 'Multiple venues', '2026-06-01 19:00:00', 'active'),
        ('xAI Developer Summit', 'AI innovation conference', 5000, 5000, 49900, 'Austin, TX', '2025-12-10 09:00:00', 'active'),
        ('Crypto Carnival Lagos', 'Blockchain & crypto festival', 12000, 12000, 8900, 'Lagos, Nigeria', '2025-11-15 10:00:00', 'active')
    `).run();
    console.log('✅ Sample events seeded');
  } else {
    console.log(`[DB] ${eventCount} events already exist — skipping seed`);
  }

} catch (err) {
  console.error('[DB] Failed to initialize database:', err.message);
  console.error(err.stack);
  process.exit(1);  // Crash early in dev if DB fails
}

export default db;