// src/services/eventService.js
import db from '../config/db.js';

const eventService = {
  createEvent(name, totalCapacity, priceCents) {
    const result = db
      .prepare(`
        INSERT INTO events (name, total_capacity, remaining_capacity, price_cents) 
        VALUES (?, ?, ?, ?)
      `)
      .run(name, totalCapacity, totalCapacity, priceCents);

    return { eventId: result.lastInsertRowid };
  },

  updateEvent(eventId, updates) {
    // TODO: implement with optimistic locking
  },

  deleteEvent(eventId) {
    // TODO: implement with checks for existing bookings/tickets
  }
};

export default eventService;