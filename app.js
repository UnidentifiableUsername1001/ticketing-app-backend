import express from 'express';
import cors from 'cors';
import { router as authRoutes } from './routes/authRoutes.js';
import { router as ticketRoutes } from './routes/ticketRoutes.js';
import { router as userRoutes } from './routes/userRoutes.js';
import { router as departmentRoutes } from './routes/departmentRoutes.js';
import { router as companyRoutes } from './routes/companyRoutes.js';
import supertest from 'supertest';

const app = express();

app.use(cors({
    origin: [
        'https://wisetickets.co.uk',
        'http://localhost:5173'
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));

app.use(express.json());

// Route files
app.use('/api/auth', authRoutes);

app.use('/api/ticket', ticketRoutes);

app.use('/api/users', userRoutes);

app.use('/api/department', departmentRoutes);

app.use('/api/company', companyRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).send('Internal Server Error');
});

export {
    app
}

