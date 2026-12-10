import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { bookingController } from './booking.controller.js';

const router = Router();

router.post('/', authenticate, bookingController.createBooking);
router.get('/', authenticate, bookingController.getUserBookings);
router.patch('/:id/cancel', authenticate, bookingController.cancelBooking);

export const bookingRoutes = router;
