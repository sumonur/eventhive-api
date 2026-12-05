import { Pool } from 'pg';
import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const pool: Pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

export const initDB = async (): Promise<void> => {
    await pool.query(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            role VARCHAR(15) NOT NULL DEFAULT 'attendee',
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            category VARCHAR(50) NOT NULL,
            date TIMESTAMP NOT NULL,
            location VARCHAR(255) NOT NULL,
            total_seats INTEGER NOT NULL CHECK (total_seats > 0),
            available_seats INTEGER NOT NULL,
            price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
            organizer_id INTEGER NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        
            CONSTRAINT fk_events_organizer
                FOREIGN KEY (organizer_id)
                REFERENCES users(id),

            CONSTRAINT chk_available_seats
                CHECK (
                    available_seats >= 0
                    AND available_seats <= total_seats
                )
        );

        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            event_id INTEGER NOT NULL,
            attendee_id INTEGER NOT NULL,
            tickets_booked INTEGER NOT NULL
                CHECK (tickets_booked > 0),
            total_price NUMERIC(10, 2) NOT NULL,
            status VARCHAR(15) NOT NULL DEFAULT 'confirmed'
                CHECK (status IN ('confirmed', 'cancelled')),
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT fk_bookings_event
                FOREIGN KEY (event_id)
                REFERENCES events(id)
                ON DELETE CASCADE,

            CONSTRAINT fk_bookings_attendee
                FOREIGN KEY (attendee_id)
                REFERENCES users(id)
        )
        `);
    console.log('Connected to PostgreSQL database');
};