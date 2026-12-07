import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { bookingController } from './booking.controller';

const router = Router();

router.post('/', authenticate, bookingController.createBooking);
router.get('/', authenticate, bookingController.getUserBookings);
router.patch('/:id/cancel', authenticate, bookingController.cancelBooking);

export const bookingRoutes = router;
