import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../../config/db.js';

interface BookingRecord extends QueryResultRow {
    id: number;
    event_id: number;
    attendee_id: number;
    tickets_booked: number;
    total_price: string;
    status: 'confirmed' | 'cancelled';
    created_at: Date;
    updated_at: Date;
}

interface BookingListRecord extends QueryResultRow {
    id: number;
    event: {
        id: number;
        title: string;
        date: Date;
        location: string;
    };
    tickets_booked: number;
    total_price: string;
    status: 'confirmed' | 'cancelled';
    created_at: Date;
}

interface BookingListRow extends QueryResultRow {
    id: number;
    event_id: number;
    title: string;
    date: Date;
    location: string;
    tickets_booked: number;
    total_price: string;
    status: 'confirmed' | 'cancelled';
    created_at: Date;
}

type CreateBookingResult =
    | { status: 'event_not_found' }
    | { status: 'own_event' }
    | { status: 'event_passed' }
    | { status: 'insufficient_seats' }
    | { status: 'created'; booking: BookingRecord };

type CancelBookingResult =
    | { status: 'not_found' }
    | { status: 'forbidden' }
    | { status: 'already_cancelled' }
    | { status: 'event_passed' }
    | { status: 'cancelled'; booking: BookingRecord };

const rollback = async (client: PoolClient): Promise<void> => {
    try {
        await client.query('ROLLBACK');
    } catch (error) {
        console.error('Error rolling back booking transaction:', error);
    }
};

const createBooking = async (
    eventId: number,
    attendeeId: number,
    ticketsBooked: number
): Promise<CreateBookingResult> => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const eventResult = await client.query<{
            organizer_id: number;
            available_seats: number;
            has_passed: boolean;
        }>(
            `SELECT organizer_id, available_seats,
                    date <= clock_timestamp() AS has_passed
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [eventId]
        );

        const event = eventResult.rows[0];
        if (!event) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'event_not_found' };
        }

        if (event.organizer_id === attendeeId) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'own_event' };
        }

        if (event.has_passed) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'event_passed' };
        }

        if (event.available_seats < ticketsBooked) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'insufficient_seats' };
        }

        await client.query(
            `UPDATE events
             SET available_seats = available_seats - $2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [eventId, ticketsBooked]
        );

        const bookingResult = await client.query<BookingRecord>(
            `INSERT INTO bookings (
                event_id, attendee_id, tickets_booked, total_price, status
             )
            SELECT id, $2, $3::integer, price * $3::integer, 'confirmed'
             FROM events
             WHERE id = $1
             RETURNING id, event_id, attendee_id, tickets_booked,
                       total_price, status, created_at, updated_at`,
            [eventId, attendeeId, ticketsBooked]
        );

        const booking = bookingResult.rows[0];
        if (!booking) {
            throw new Error('Booking insert did not return the created booking');
        }

        await client.query('COMMIT');
        transactionStarted = false;
        return { status: 'created', booking };
    } catch (error) {
        if (transactionStarted) {
            await rollback(client);
        }
        throw error;
    } finally {
        client.release();
    }
};

const getUserBookings = async (attendeeId: number): Promise<BookingListRecord[]> => {
    const result = await pool.query<BookingListRow>(
        `SELECT b.id, e.id AS event_id, e.title, e.date, e.location,
                b.tickets_booked, b.total_price, b.status, b.created_at
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.attendee_id = $1
         ORDER BY b.created_at DESC`,
        [attendeeId]
    );

    return result.rows.map(({ event_id, title, date, location, ...booking }) => ({
        ...booking,
        event: {
            id: event_id,
            title,
            date,
            location
        }
    }));
};

const cancelBooking = async (
    bookingId: number,
    attendeeId: number
): Promise<CancelBookingResult> => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const initialBookingResult = await client.query<{ event_id: number }>(
            'SELECT event_id FROM bookings WHERE id = $1',
            [bookingId]
        );
        const initialBooking = initialBookingResult.rows[0];

        if (!initialBooking) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'not_found' };
        }

        const eventResult = await client.query<{ has_passed: boolean }>(
            `SELECT date <= clock_timestamp() AS has_passed
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [initialBooking.event_id]
        );

        if (!eventResult.rows[0]) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'not_found' };
        }

        const bookingResult = await client.query<BookingRecord>(
            `SELECT id, event_id, attendee_id, tickets_booked,
                    total_price, status, created_at, updated_at
             FROM bookings
             WHERE id = $1
             FOR UPDATE`,
            [bookingId]
        );
        const booking = bookingResult.rows[0];

        if (!booking) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'not_found' };
        }

        if (booking.attendee_id !== attendeeId) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'forbidden' };
        }

        if (booking.status === 'cancelled') {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'already_cancelled' };
        }

        if (eventResult.rows[0].has_passed) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return { status: 'event_passed' };
        }

        const updatedBookingResult = await client.query<BookingRecord>(
            `UPDATE bookings
             SET status = 'cancelled',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING id, event_id, attendee_id, tickets_booked,
                       total_price, status, created_at, updated_at`,
            [bookingId]
        );

        await client.query(
            `UPDATE events
             SET available_seats = available_seats + $2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [booking.event_id, booking.tickets_booked]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        const updatedBooking = updatedBookingResult.rows[0];
        if (!updatedBooking) {
            throw new Error('Booking update did not return the updated booking');
        }

        return { status: 'cancelled', booking: updatedBooking };
    } catch (error) {
        if (transactionStarted) {
            await rollback(client);
        }
        throw error;
    } finally {
        client.release();
    }
};

export const bookingService = {
    createBooking,
    getUserBookings,
    cancelBooking
};
