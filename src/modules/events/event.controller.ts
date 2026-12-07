import type { Request, Response } from 'express';
import { eventService, type EventUpdates } from './event.service.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;

const isValidDate = (value: unknown): value is string =>
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !Number.isNaN(Date.parse(value));

const parseEventId = (value: unknown): number | null => {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const id = Number(value);
    return Number.isInteger(id) && id <= 2147483647 ? id : null;
};

const isValidSeats = (value: unknown): value is number =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 2147483647;

const isValidPrice = (value: unknown): value is number =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 99999999.99;

const createEvent = async (req: Request, res: Response) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication token is required'
            });
        }

        if (!isRecord(req.body)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid event data'
            });
        }

        const { title, description, category, date, location, total_seats, price } = req.body;

        if (
            !isNonEmptyString(title) ||
            !isNonEmptyString(description) ||
            !isNonEmptyString(category) ||
            !isValidDate(date) ||
            !isNonEmptyString(location) ||
            !isValidSeats(total_seats) ||
            !isValidPrice(price) ||
            title.trim().length > 255 ||
            category.trim().length > 50 ||
            location.trim().length > 255
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or missing event fields'
            });
        }

        const result = await eventService.createEvent({
            title: title.trim(),
            description: description.trim(),
            category: category.trim(),
            date: new Date(date).toISOString(),
            location: location.trim(),
            total_seats,
            price,
            organizerId: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: 'Event created successfully',
            data: result
        });
    } catch (error) {
        console.error('Error creating event:', error);
        return res.status(500).json({
            success: false,
            message: 'Error creating event'
        });
    }
};

const getAllEvents = async (req: Request, res: Response) => {
    try {
        const search = req.query.search;

        if (search !== undefined && typeof search !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Search must be a single string'
            });
        }

        const events = await eventService.getAllEvents(
            typeof search === 'string' ? search.trim() : ''
        );

        return res.status(200).json({
            success: true,
            message: 'Events retrieved successfully',
            data: events
        });
    } catch (error) {
        console.error('Error retrieving events:', error);
        return res.status(500).json({
            success: false,
            message: 'Error retrieving events'
        });
    }
};

const getEventById = async (req: Request, res: Response) => {
    const eventId = parseEventId(req.params.id);

    if (eventId === null) {
        return res.status(400).json({
            success: false,
            message: 'Invalid event id'
        });
    }

    try {
        const event = await eventService.getEventById(eventId);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Event retrieved successfully',
            data: event
        });
    } catch (error) {
        console.error('Error retrieving event:', error);
        return res.status(500).json({
            success: false,
            message: 'Error retrieving event'
        });
    }
};

const updateEvent = async (req: Request, res: Response) => {
    const eventId = parseEventId(req.params.id);

    if (eventId === null) {
        return res.status(400).json({
            success: false,
            message: 'Invalid event id'
        });
    }

    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    if (!isRecord(req.body) || Object.keys(req.body).length === 0) {
        return res.status(400).json({
            success: false,
            message: 'Request body must contain at least one updatable field'
        });
    }

    const supportedFields = [
        'title',
        'description',
        'category',
        'date',
        'location',
        'total_seats',
        'price'
    ];
    const entries = Object.entries(req.body);

    if (entries.some(([field]) => !supportedFields.includes(field))) {
        return res.status(400).json({
            success: false,
            message: 'Request contains an unsupported field'
        });
    }

    const updates: EventUpdates = {};

    for (const [field, value] of entries) {
        if (['title', 'description', 'category', 'location'].includes(field)) {
            if (
                !isNonEmptyString(value) ||
                (field === 'title' && value.trim().length > 255) ||
                (field === 'category' && value.trim().length > 50) ||
                (field === 'location' && value.trim().length > 255)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${field}`
                });
            }

            if (field === 'title') updates.title = value.trim();
            if (field === 'description') updates.description = value.trim();
            if (field === 'category') updates.category = value.trim();
            if (field === 'location') updates.location = value.trim();
        } else if (field === 'date') {
            if (!isValidDate(value)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid date'
                });
            }
            updates.date = new Date(value).toISOString();
        } else if (field === 'total_seats') {
            if (!isValidSeats(value)) {
                return res.status(400).json({
                    success: false,
                    message: 'total_seats must be a positive integer'
                });
            }
            updates.total_seats = value;
        } else if (field === 'price') {
            if (!isValidPrice(value)) {
                return res.status(400).json({
                    success: false,
                    message: 'price must be a non-negative number'
                });
            }
            updates.price = value;
        }
    }

    try {
        const result = await eventService.updateEvent(
            eventId,
            req.user.id,
            updates
        );

        if (result.status === 'not_found') {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        if (result.status === 'forbidden') {
            return res.status(403).json({
                success: false,
                message: 'You are not the organizer of this event'
            });
        }

        if (result.status === 'insufficient_seats') {
            return res.status(400).json({
                success: false,
                message: 'total_seats cannot be less than confirmed tickets sold'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Event updated successfully',
            data: result.event
        });
    } catch (error) {
        console.error('Error updating event:', error);
        return res.status(500).json({
            success: false,
            message: 'Error updating event'
        });
    }
};

const deleteEvent = async (req: Request, res: Response) => {
    const eventId = parseEventId(req.params.id);

    if (eventId === null) {
        return res.status(400).json({
            success: false,
            message: 'Invalid event id'
        });
    }

    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required'
        });
    }

    try {
        const result = await eventService.deleteEvent(eventId, req.user.id);

        if (result.status === 'not_found') {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        if (result.status === 'forbidden') {
            return res.status(403).json({
                success: false,
                message: 'You are not the organizer of this event'
            });
        }

        if (result.status === 'has_confirmed_bookings') {
            return res.status(400).json({
                success: false,
                message: 'Events with confirmed bookings cannot be deleted'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Event deleted successfully',
            data: null
        });
    } catch (error) {
        console.error('Error deleting event:', error);
        return res.status(500).json({
            success: false,
            message: 'Error deleting event'
        });
    }
};

export const eventController = {
    createEvent,
    getAllEvents,
    getEventById,
    updateEvent,
    deleteEvent
};
