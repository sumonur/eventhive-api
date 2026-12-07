import express, { type Application, type Request, type Response } from 'express';
import { initDB } from './config/db.js';
import { bookingRoutes } from './modules/bookings/booking.route.js';
import { eventRoutes } from './modules/events/event.route.js';
import { userRoutes } from './modules/users/user.route.js';

const app: Application = express();
let dbInitialization: Promise<void> | undefined;

export const initializeDatabase = (): Promise<void> => {
    if (!dbInitialization) {
        dbInitialization = initDB().catch((error: unknown) => {
            dbInitialization = undefined;
            throw error;
        });
    }

    return dbInitialization;
};

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: 'This is root route',
        author: 'Sumonur Rahman',
    });
});

app.use(async (_req, _res, next) => {
    await initializeDatabase();
    next();
});

app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

export default app;