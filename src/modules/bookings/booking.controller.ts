import type { Request, Response } from 'express';
import { bookingService } from './booking.service.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isPositiveInteger = (value: unknown): value is number =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 2147483647;

const parseBookingId = (value: unknown): number | null => {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const id = Number(value);
    return Number.isInteger(id) && id <= 2147483647 ? id : null;
};

const createBooking = async (req: Request, res: Response) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    if (!isRecord(req.body)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid booking data',
            errors: [
                { field: 'event_id', message: 'Must be a positive integer' },
                { field: 'tickets_booked', message: 'Must be a positive integer' }
            ]
        });
    }

    const { event_id: eventId, tickets_booked: ticketsBooked } = req.body;
    const errors: { field: string; message: string }[] = [];

    if (!isPositiveInteger(eventId)) {
        errors.push({ field: 'event_id', message: 'Must be a positive integer' });
    }

    if (!isPositiveInteger(ticketsBooked)) {
        errors.push({ field: 'tickets_booked', message: 'Must be at least 1' });
    }

    if (errors.length > 0 || !isPositiveInteger(eventId) || !isPositiveInteger(ticketsBooked)) {
        return res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors
        });
    }

    try {
        const result = await bookingService.createBooking(
            eventId,
            req.user.id,
            ticketsBooked
        );

        if (result.status === 'event_not_found') {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        if (result.status === 'own_event') {
            return res.status(403).json({
                success: false,
                message: 'Organizers cannot book their own events'
            });
        }

        if (result.status === 'event_passed') {
            return res.status(400).json({
                success: false,
                message: 'Cannot book tickets for an event that has already started'
            });
        }

        if (result.status === 'insufficient_seats') {
            return res.status(400).json({
                success: false,
                message: 'Insufficient available seats for this event'
            });
        }

        return res.status(201).json({
            success: true,
            message: 'Tickets booked successfully',
            data: result.booking
        });
    } catch (error) {
        console.error('Error creating booking:', error);
        return res.status(500).json({
            success: false,
            message: 'Error creating booking'
        });
    }
};

const getUserBookings = async (req: Request, res: Response) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    try {
        const bookings = await bookingService.getUserBookings(req.user.id);
        return res.status(200).json({
            success: true,
            message: 'Bookings retrieved successfully',
            data: bookings
        });
    } catch (error) {
        console.error('Error retrieving bookings:', error);
        return res.status(500).json({
            success: false,
            message: 'Error retrieving bookings'
        });
    }
};

const cancelBooking = async (req: Request, res: Response) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    const bookingId = parseBookingId(req.params.id);
    if (bookingId === null) {
        return res.status(400).json({
            success: false,
            message: 'Invalid booking id'
        });
    }

    try {
        const result = await bookingService.cancelBooking(bookingId, req.user.id);

        if (result.status === 'not_found') {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        if (result.status === 'forbidden') {
            return res.status(403).json({
                success: false,
                message: 'You are not the attendee of this booking'
            });
        }

        if (result.status === 'already_cancelled') {
            return res.status(409).json({
                success: false,
                message: 'Booking is already cancelled'
            });
        }

        if (result.status === 'event_passed') {
            return res.status(400).json({
                success: false,
                message: 'A booking cannot be cancelled after the event has started'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Booking cancelled successfully',
            data: result.booking
        });
    } catch (error) {
        console.error('Error cancelling booking:', error);
        return res.status(500).json({
            success: false,
            message: 'Error cancelling booking'
        });
    }
};

export const bookingController = {
    createBooking,
    getUserBookings,
    cancelBooking
};
