import app, { initializeDatabase } from './app.js';

const startServer = async (): Promise<void> => {
    try {
        await initializeDatabase();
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
