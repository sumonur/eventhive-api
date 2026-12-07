import app, { initializeDatabase } from './app.js';

const startServer = async (): Promise<void> => {
    try {
        await initializeDatabase();
        app.listen(3000, () => {
            console.log('Server running at http://localhost:3000/');
        });
    } catch (error) {
        console.error('Failed to initialize PostgreSQL database:', error);
        process.exitCode = 1;
    }
};

void startServer();
