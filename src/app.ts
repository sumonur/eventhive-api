import express, { type Application, type Request, type Response} from 'express';
import dotenv from 'dotenv';
import { initDB } from './config/db';
import { bookingRoutes } from './modules/bookings/booking.route';
import { eventRoutes } from './modules/events/event.route';
import { userRoutes } from './modules/users/user.route';

dotenv.config({ quiet: true });

const app: Application = express();

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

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

const startServer = async () => {
    try {
        await initDB();
        const port = Number(process.env.PORT || 3000);
        app.listen(port, () => {
            console.log(`Server running at http://localhost:${port}/`);
        });
    } catch (error) {
        console.error('Failed to initialize PostgreSQL database:', error);
        process.exitCode = 1;
    }
};

void startServer();