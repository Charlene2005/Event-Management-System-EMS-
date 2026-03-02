// src/controllers/authController.js
import authService from '../services/authService.js';

const authController = {
    /**
     * Register a new user (now supports optional role)
     * Role can be 'user' (default), 'admin', or 'superadmin'
     * In production, restrict 'admin'/'superadmin' to superadmin-only or via admin panel
     */
    async register(req, res, next) {
        try {
            const { email, password, role = 'user' } = req.body;

            // Optional: basic role validation here (can be moved to Zod in validate.js)
            const allowedRoles = ['user', 'admin', 'superadmin'];
            if (!allowedRoles.includes(role)) {
                const err = new Error(`Invalid role. Allowed: ${allowedRoles.join(', ')}`);
                err.statusCode = 400;
                return next(err);
            }

            // For security: in production, only allow 'user' during self-registration
            // 'admin' and 'superadmin' should be assigned by superadmin later
            // For now we allow it (useful for initial setup/testing)
            const result = await authService.register(email, password, role);

            res.status(201).json({
                message: 'Account created successfully',
                userId: result.userId,
                email: result.email,
                role: result.role,           // ← now included
                createdAt: result.createdAt  // optional: if you return it from service
            });
        } catch (err) {
            next(err);
        }
    },

    /**
     * Login user and set HttpOnly cookie
     */
    async login(req, res, next) {
        try {
            const { token, userId, email, role } = await authService.login(
                req.body.email,
                req.body.password
            );

            res.cookie('token', token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 24 * 60 * 60 * 1000 // 24 hours
            });

            res.json({
                message: 'Login successful',
                userId,
                email,
                role                     // ← now includes role after login
            });
        } catch (err) {
            next(err);
        }
    },

    /**
     * Logout – clear cookie
     */
    logout(req, res) {
        res.clearCookie('token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        res.json({ message: 'Logged out successfully' });
    }
};

export default authController;