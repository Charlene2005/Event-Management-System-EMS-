// src/routes/adminRoutes.js
import { Router } from 'express';
import authMiddleware from '../middleware/auth.js';
import db from '../config/db.js';
import adminController from '../controllers/adminController.js';
import bookingController from '../controllers/bookingController.js';
import userController from '../controllers/userController.js';

const router = Router();


router.post('/events', adminController.createEvent);
router.post('/vendor-bookings', adminController.bookVendorSpace);
router.post('/attendance/scan', adminController.scanAttendance);
router.post('/bookings', bookingController.bookSpace);
router.post('/expectations', userController.submitExpectation);


// ────────────────────────────────────────────────
// Middleware: Require authentication first
// ────────────────────────────────────────────────
router.use(authMiddleware);

// ────────────────────────────────────────────────
// Middleware: Require admin or superadmin role
// ────────────────────────────────────────────────
const requireAdmin = (req, res, next) => {
    const user = db
        .prepare('SELECT role FROM users WHERE id = ?')
        .get(req.user.id);

    if (!user || !['admin', 'superadmin'].includes(user.role)) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Admin or superadmin access required'
        });
    }

    req.user.role = user.role; // attach for use in routes
    next();
};

router.use(requireAdmin);

// ────────────────────────────────────────────────
// Admin-only routes
// ────────────────────────────────────────────────

// GET /api/admin/admins
// Lists all admins + superadmins (superadmins first)
router.get('/admins', (req, res, next) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const admins = db
            .prepare(`
        SELECT 
          id, 
          email, 
          role, 
          created_at 
        FROM users 
        WHERE role IN ('admin', 'superadmin')
        ORDER BY 
          CASE role 
            WHEN 'superadmin' THEN 1 
            WHEN 'admin' THEN 2 
            ELSE 3 
          END ASC,
          created_at DESC
        LIMIT ? OFFSET ?
      `)
            .all(parseInt(limit), offset);

        const total = db
            .prepare("SELECT COUNT(*) as count FROM users WHERE role IN ('admin', 'superadmin')")
            .get().count;

        res.json({
            admins,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / limit)
            },
            message: 'Admins and superadmins retrieved'
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/admin/users
// Lists all regular users
router.get('/users', (req, res, next) => {
    try {
        const { page = 1, limit = 20, search = '' } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);
        const searchPattern = `%${search}%`;

        const query = search
            ? `
        SELECT id, email, role, created_at 
        FROM users 
        WHERE role = 'user' 
          AND email LIKE ?
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `
            : `
        SELECT id, email, role, created_at 
        FROM users 
        WHERE role = 'user' 
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `;

        const params = search ? [searchPattern, parseInt(limit), offset] : [parseInt(limit), offset];

        const users = db.prepare(query).all(...params);

        const totalQuery = search
            ? "SELECT COUNT(*) as count FROM users WHERE role = 'user' AND email LIKE ?"
            : "SELECT COUNT(*) as count FROM users WHERE role = 'user'";

        const totalParams = search ? [searchPattern] : [];
        const total = db.prepare(totalQuery).get(...totalParams).count;

        res.json({
            users,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / limit)
            },
            message: 'Regular users retrieved'
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/admin/all
// Lists ALL users (superadmin only)
router.get('/all', (req, res, next) => {
    // Restrict to superadmin only
    if (req.user.role !== 'superadmin') {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Only superadmin can view all users'
        });
    }

    try {
        const { page = 1, limit = 20 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const allUsers = db
            .prepare(`
        SELECT id, email, role, created_at 
        FROM users 
        ORDER BY role DESC, created_at DESC
        LIMIT ? OFFSET ?
      `)
            .all(parseInt(limit), offset);

        const total = db.prepare('SELECT COUNT(*) as count FROM users').get().count;

        res.json({
            users: allUsers,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / limit)
            },
            message: 'All users retrieved (superadmin only)'
        });
    } catch (err) {
        next(err);
    }
});

// Placeholder for future admin actions (examples)
// router.delete('/users/:id', ...) // superadmin only
// router.patch('/users/:id/role', ...) // change role, superadmin only

export default router;