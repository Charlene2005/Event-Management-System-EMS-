// src/middleware/validate.js
import { z } from 'zod';

export const validate = (schema) => (req, res, next) => {
    try {
        schema.parse(req.body);
        next();
    } catch (e) {
        // Improved error formatting: return first validation error message
        const firstError = e.errors?.[0];
        const message = firstError
            ? `${firstError.path.join('.')}: ${firstError.message}`
            : 'Validation failed';

        const err = new Error(message);
        err.statusCode = 400;
        err.details = e.errors; // optional: for more detailed frontend feedback
        next(err);
    }
};

export const schemas = {
    register: z.object({
        email: z.string().email('Invalid email format').trim(),
        password: z
            .string()
            .min(8, 'Password must be at least 8 characters')
            .max(128, 'Password is too long')
            .regex(
                /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
                'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
            ),
        role: z
            .enum(['user', 'admin', 'superadmin'], {
                required_error: 'Role is required',
                invalid_type_error: 'Role must be one of: user, admin, superadmin'
            })
            .optional()
            .default('user')
    }).strict(), // prevent unknown fields

    login: z.object({
        email: z.string().email('Invalid email format').trim(),
        password: z.string().min(1, 'Password is required')
    }).strict(),

    purchase: z.object({
        eventId: z
            .number({ invalid_type_error: 'eventId must be a number' })
            .int('eventId must be an integer')
            .positive('eventId must be a positive number')
    }).strict()
};