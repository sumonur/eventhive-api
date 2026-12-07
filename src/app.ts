import express, { type Application, type Request, type Response } from 'express';
import { initDB } from './config/db';
import { bookingRoutes } from './modules/bookings/booking.route';
import { eventRoutes } from './modules/events/event.route';
import { userRoutes } from './modules/users/user.route';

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

app.use(async (_req, _res, next) => {
    await initializeDatabase();
    next();
});

app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.get('/', (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: 'This is root route' ,
        author: 'Sumonur Rahman',
    });
});

export default app;