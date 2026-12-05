import express, { type Application, type Request, type Response } from 'express';
import { initDB } from './config/db';
import { bookingRoutes } from './modules/bookings/booking.route';
import { eventRoutes } from './modules/events/event.route';
import { userRoutes } from './modules/users/user.route';

const app: Application = express();

app.get('/', (req: Request, res: Response) => {
    //res.send('Hello World!');
    res.status(200).json({ 
        success: true,
        message: 'This is root route' ,
        author: 'Sumonur Rahman',
    });
});

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

app.post("/", (req: Request, res: Response) => {
    const {name, age, password} = req.body;
    res.status(200).json({
        success: true,
        message: 'This is post route',
        author: 'Sumonur Rahman',
        data: {name, age}
    });
});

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