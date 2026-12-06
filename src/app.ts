import express, { type Application } from 'express';
import { initDB } from './config/db';
import { bookingRoutes } from './modules/bookings/booking.route';
import { eventRoutes } from './modules/events/event.route';
import { userRoutes } from './modules/users/user.route';

const app: Application = express();

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

const startServer = async () => {
    try {
        await initDB();
        app.listen(3000, () => {
            console.log('Server running at http://localhost:3000/');
        });
    } catch (error) {
        console.error('Failed to initialize PostgreSQL database:', error);
        process.exitCode = 1;
    }
};

void startServer();