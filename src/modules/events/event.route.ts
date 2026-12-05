import { Router } from 'express';
import { authenticate, requireOrganizer } from '../../middleware/auth.middleware';
import { eventController } from './event.controller';

const router = Router();

router.post('/', authenticate, requireOrganizer, eventController.createEvent);
router.get('/', eventController.getAllEvents);
router.get('/:id', eventController.getEventById);
router.patch('/:id', authenticate, requireOrganizer, eventController.updateEvent);
router.put('/:id', authenticate, requireOrganizer, eventController.updateEvent);
router.delete('/:id', authenticate, requireOrganizer, eventController.deleteEvent);

export const eventRoutes = router;
