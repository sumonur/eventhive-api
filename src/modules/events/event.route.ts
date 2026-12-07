import { Router } from 'express';
import { authenticate, requireOrganizer } from '../../middleware/auth.middleware.js';
import { eventController } from './event.controller.js';

const router = Router();

router.post('/', authenticate, requireOrganizer, eventController.createEvent);
router.get('/', eventController.getAllEvents);
router.get('/:id', eventController.getEventById);
router.patch('/:id', authenticate, requireOrganizer, eventController.updateEvent);
router.put('/:id', authenticate, requireOrganizer, eventController.updateEvent);
router.delete('/:id', authenticate, requireOrganizer, eventController.deleteEvent);

export const eventRoutes = router;
