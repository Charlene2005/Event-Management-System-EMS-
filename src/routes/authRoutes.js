// src/routes/authRoutes.js
import { Router } from 'express';
import authController from '../controllers/authController.js';
import { validate, schemas } from '../middleware/validate.js';

const router = Router();

router.post('/register', validate(schemas.register), authController.register);
router.post('/login', validate(schemas.login), authController.login);
router.post('/logout', authController.logout);

export default router;