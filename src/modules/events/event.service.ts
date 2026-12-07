import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../../config/db.js';

interface EventRecord extends QueryResultRow {
    id: number;
    title: string;
    description: string;
    category: string;
    date: Date;
    location: string;
    total_seats: number;
    available_seats: number;
    price: string;
    organizer_id: number;
    created_at: Date;
    updated_at: Date;
}

interface EventDetail extends EventRecord {
    organizer: {
        id: number;
        name: string;
        email: string;
    };
}

interface NewEvent {
    title: string;
    description: string;
    category: string;
    date: string;
    location: string;
    total_seats: number;
    price: number;
    organizerId: number;
}

export interface EventUpdates {
    title?: string;
    description?: string;
    category?: string;
    date?: string;
    location?: string;
    total_seats?: number;
    price?: number;
}

type UpdateEventResult =
    | { status: 'not_found' }
    | { status: 'forbidden' }
    | { status: 'insufficient_seats' }
    | { status: 'updated'; event: EventRecord };

type DeleteEventResult =
    | { status: 'not_found' }
    | { status: 'forbidden' }
    | { status: 'has_confirmed_bookings' }
    | { status: 'deleted' };

const createEvent = async (event: NewEvent): Promise<EventRecord> => {
    const result = await pool.query<EventRecord>(
        `INSERT INTO events (
            title, description, category, date, location,
            total_seats, available_seats, price, organizer_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
         RETURNING id, title, description, category, date, location,
                   total_seats, available_seats, price, organizer_id,
                   created_at, updated_at`,
        [
            event.title,
            event.description,
            event.category,
            event.date,
            event.location,
            event.total_seats,
            event.price,
            event.organizerId
        ]
    );

    const createdEvent = result.rows[0];
    if (!createdEvent) {
        throw new Error('Event insert did not return the created event');
    }

    return createdEvent;
};

const getAllEvents = async (search: string): Promise<EventRecord[]> => {
    const result = search
        ? await pool.query<EventRecord>(
            `SELECT id, title, description, category, date, location,
                    total_seats, available_seats, price, organizer_id,
                    created_at, updated_at
             FROM events
             WHERE title ILIKE $1 OR description ILIKE $1
             ORDER BY created_at DESC`,
            [`%${search}%`]
        )
        : await pool.query<EventRecord>(
            `SELECT id, title, description, category, date, location,
                    total_seats, available_seats, price, organizer_id,
                    created_at, updated_at
             FROM events
             ORDER BY created_at DESC`
        );

    return result.rows;
};

const getEventById = async (eventId: number): Promise<EventDetail | null> => {
    const result = await pool.query<EventDetail>(
        `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
                e.total_seats, e.available_seats, e.price, e.organizer_id,
                json_build_object(
                    'id', u.id,
                    'name', u.name,
                    'email', u.email
                ) AS organizer,
                e.created_at, e.updated_at
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         WHERE e.id = $1`,
        [eventId]
    );

    return result.rows[0] ?? null;
};

const rollback = async (client: PoolClient): Promise<void> => {
    try {
        await client.query('ROLLBACK');
    } catch (error) {
        console.error('Error rolling back event transaction:', error);
    }
};

const updateEvent = async (
    eventId: number,
    organizerId: number,
    updates: EventUpdates
): Promise<UpdateEventResult> => {
    const fieldColumns: Record<keyof EventUpdates, string> = {
        title: 'title',
        description: 'description',
        category: 'category',
        date: 'date',
        location: 'location',
        total_seats: 'total_seats',
        price: 'price'
    };

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const eventResult = await client.query<{ organizer_id: number }>(
            'SELECT organizer_id FROM events WHERE id = $1 FOR UPDATE',
            [eventId]
        );

        const event = eventResult.rows[0];
        if (!event) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'not_found' };
        }

        if (event.organizer_id !== organizerId) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'forbidden' };
        }

        const values: (string | number)[] = [];
        const setClauses: string[] = [];

        for (const field of Object.keys(fieldColumns) as (keyof EventUpdates)[]) {
            const value = updates[field];
            if (value !== undefined) {
                values.push(value);
                setClauses.push(`${fieldColumns[field]} = $${values.length}`);
            }
        }

        if (updates.total_seats !== undefined) {
            const soldResult = await client.query<{ sold: number }>(
                `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
                 FROM bookings
                 WHERE event_id = $1 AND status = 'confirmed'`,
                [eventId]
            );
            const soldRow = soldResult.rows[0];
            if (!soldRow) {
                throw new Error('Confirmed booking count query returned no result');
            }
            const sold = soldRow.sold;
            const newAvailableSeats = updates.total_seats - sold;

            if (newAvailableSeats < 0) {
                await client.query('ROLLBACK');
                transactionStarted = false;
                return { status: 'insufficient_seats' };
            }

            values.push(newAvailableSeats);
            setClauses.push(`available_seats = $${values.length}`);
        }

        setClauses.push('updated_at = CURRENT_TIMESTAMP');
        values.push(eventId);

        const result = await client.query<EventRecord>(
            `UPDATE events
             SET ${setClauses.join(', ')}
             WHERE id = $${values.length}
             RETURNING id, title, description, category, date, location,
                       total_seats, available_seats, price, organizer_id,
                       created_at, updated_at`,
            values
        );

        await client.query('COMMIT');
        transactionStarted = false;

        const updatedEvent = result.rows[0];
        if (!updatedEvent) {
            throw new Error('Event update did not return the updated event');
        }

        return { status: 'updated', event: updatedEvent };
    } catch (error) {
        if (transactionStarted) {
            await rollback(client);
        }
        throw error;
    } finally {
        client.release();
    }
};

const deleteEvent = async (
    eventId: number,
    organizerId: number
): Promise<DeleteEventResult> => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const eventResult = await client.query<{ organizer_id: number }>(
            'SELECT organizer_id FROM events WHERE id = $1 FOR UPDATE',
            [eventId]
        );

        const event = eventResult.rows[0];
        if (!event) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'not_found' };
        }

        if (event.organizer_id !== organizerId) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'forbidden' };
        }

        const bookingsResult = await client.query(
            `SELECT 1 FROM bookings
             WHERE event_id = $1 AND status = 'confirmed'
             LIMIT 1`,
            [eventId]
        );

        if (bookingsResult.rows.length > 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'has_confirmed_bookings' };
        }

        await client.query('DELETE FROM events WHERE id = $1', [eventId]);
        await client.query('COMMIT');
        transactionStarted = false;

        return { status: 'deleted' };
    } catch (error) {
        if (transactionStarted) {
            await rollback(client);
        }
        throw error;
    } finally {
        client.release();
    }
};

export const eventService = {
    createEvent,
    getAllEvents,
    getEventById,
    updateEvent,
    deleteEvent
};
