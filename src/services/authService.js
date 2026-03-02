// src/services/authService.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET;
const SALT_ROUNDS = 12;

const authService = {
    /**
     * Register new user – now accepts and saves role
     */
    async register(email, password, role = 'user') {
        // Validate role (extra safety layer)
        const allowedRoles = ['user', 'admin', 'superadmin'];
        if (!allowedRoles.includes(role)) {
            const err = new Error(`Invalid role. Allowed: ${allowedRoles.join(', ')}`);
            err.statusCode = 400;
            throw err;
        }

        const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (exists) {
            const err = new Error('Email already registered');
            err.statusCode = 409;
            throw err;
        }

        const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

        const result = db.prepare(
            'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)'
        ).run(email, password_hash, role);

        return {
            userId: result.lastInsertRowid,
            email,
            role  // ← now returning role
        };
    },

    /**
     * Login – now returns role as well
     */
    async login(email, password) {
        const user = db.prepare(
            'SELECT id, password_hash, email, role FROM users WHERE email = ?'
        ).get(email);

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            const err = new Error('Invalid credentials');
            err.statusCode = 401;
            throw err;
        }

        const token = jwt.sign(
            { userId: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        return {
            token,
            userId: user.id,
            email: user.email,
            role: user.role || 'user'  // ← now returning role
        };
    },

    logout() {
        return { success: true };
    }
};

export default authService;