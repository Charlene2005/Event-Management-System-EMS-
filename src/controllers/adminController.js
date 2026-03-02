// src/controllers/adminController.js
import eventService from '../services/eventService.js';
import bookingService from '../services/bookingService.js';
import attendanceService from '../services/attendanceService.js';

const adminController = {
    async createEvent(req, res, next) {
        try {
            const { name, totalCapacity, priceCents } = req.body;
            const result = eventService.createEvent(name, totalCapacity, priceCents);
            res.status(201).json(result);
        } catch (err) {
            next(err);
        }
    },

    async bookVendorSpace(req, res, next) {
        try {
            const { eventId } = req.body;
            const result = bookingService.bookSpace(req.user.id, eventId, 'vendor_booth');
            res.status(201).json(result);
        } catch (err) {
            next(err);
        }
    },

    async scanAttendance(req, res, next) {
        try {
            const { ticketId, bookingId, userId, eventId } = req.body;
            const result = attendanceService.recordAttendance(ticketId, bookingId, userId, eventId);
            res.status(200).json(result);
        } catch (err) {
            next(err);
        }
    },
};

export default adminController;