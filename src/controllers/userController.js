// src/controllers/userController.js
import ticketService from '../services/ticketService.js';
import qrService from '../services/qrService.js';
import expectationService from '../services/expectationService.js'; // ← new import
import db from '../config/db.js';

const userController = {
  /**
   * Get current user's profile (includes role)
   */
  async getProfile(req, res, next) {
    try {
      const user = db
        .prepare('SELECT id, email, role, created_at FROM users WHERE id = ?')
        .get(req.user.id);

      if (!user) {
        const err = new Error('User not found');
        err.statusCode = 404;
        return next(err);
      }

      res.json({
        id: user.id,
        email: user.email,
        role: user.role || 'user', // fallback if role is missing
        created_at: user.created_at
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Get list of tickets owned by the current user
   */
  async getMyTickets(req, res, next) {
    try {
      const tickets = db
        .prepare(`
          SELECT 
            t.id, 
            t.event_id, 
            e.name as event_name, 
            e.price_cents, 
            t.purchased_at 
          FROM tickets t 
          JOIN events e ON t.event_id = e.id 
          WHERE t.user_id = ?
          ORDER BY t.purchased_at DESC
        `)
        .all(req.user.id);

      res.json({ tickets });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Purchase a ticket (atomic + idempotent via middleware)
   */
  async purchaseTicket(req, res, next) {
    try {
      // Optional future restriction: only 'user' role can buy tickets
      // if (req.user.role !== 'user') {
      //   const err = new Error('Only regular users can purchase tickets');
      //   err.statusCode = 403;
      //   return next(err);
      // }

      const result = ticketService.purchaseTicket(req.user.id, req.body.eventId);
      const qr = await qrService.generateForTicket(result.ticketId, req.user.id);

      res.status(201).json({
        success: true,
        ticketId: result.ticketId,
        eventId: result.eventId,
        amountCents: result.amountCents,
        message: 'Ticket purchased successfully',
        qrCodeDataUrl: qr.qrCode,
        signedToken: qr.signedToken
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Get QR code for a specific ticket (ownership verified)
   */
  async getTicketQR(req, res, next) {
    try {
      const ticketId = parseInt(req.params.ticketId, 10);

      const ticket = db
        .prepare('SELECT id FROM tickets WHERE id = ? AND user_id = ?')
        .get(ticketId, req.user.id);

      if (!ticket) {
        const err = new Error('Ticket not found or access denied');
        err.statusCode = 404;
        return next(err);
      }

      const qr = await qrService.generateForTicket(ticketId, req.user.id);

      res.json({
        ticketId,
        signedToken: qr.signedToken,
        qrCodeDataUrl: qr.qrCode
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Submit attendee expectations for an event
   * This is separate from booking/ticket purchase
   */
  async submitExpectation(req, res, next) {
    try {
      const { eventId, expectationText } = req.body;

      if (!eventId || !expectationText || typeof expectationText !== 'string' || expectationText.trim() === '') {
        const err = new Error('eventId and expectationText are required and must be non-empty');
        err.statusCode = 400;
        return next(err);
      }

      const result = expectationService.submitExpectation(req.user.id, eventId, expectationText.trim());

      res.status(201).json({
        success: true,
        message: 'Expectation submitted successfully',
        expectationId: result.expectationId,
        eventId,
        userId: req.user.id
      });
    } catch (err) {
      next(err);
    }
  }
};

export default userController;