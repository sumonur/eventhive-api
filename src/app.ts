import express, { type Application, type Request, type Response} from 'express';
import dotenv from 'dotenv';
import { initDB } from './config/db.js';
import { bookingRoutes } from './modules/bookings/booking.route.js';
import { eventRoutes } from './modules/events/event.route.js';
import { userRoutes } from './modules/users/user.route.js';

dotenv.config({ quiet: true });

const app: Application = express();

let databaseInitialization: Promise<void> | undefined;

export const initializeDatabase = (): Promise<void> => {
    if (!databaseInitialization) {
        databaseInitialization = initDB().catch((error: unknown) => {
            databaseInitialization = undefined;
            throw error;
        });
    }

    return databaseInitialization;
};

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

app.use(async (_req, _res, next) => {
    try {
        await initializeDatabase();
        next();
    } catch (error) {
        next(error);
    }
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