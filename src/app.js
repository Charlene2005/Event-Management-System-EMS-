// src/app.js
import express from 'express';          // ← must import express
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import adminRoutes from './routes/adminRoutes.js';


dotenv.config();

const app = express();                  // ← must create the app instance here

app.use(express.json());
app.use(cookieParser());

// Your routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/admin', adminRoutes);

// Global error handler (this is probably line ~7 or later)
app.use((err, req, res, next) => {
    // ... your error handler code ...
});

// Optional 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not Found' });
});

export default app;                     // ← must export it so server.js can import it