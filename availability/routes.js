import express from 'express';
import * as controller from '../availability/controller.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

router.post('/', authMiddleware(), controller.createAvailability);
router.get('/:psyId', controller.getAvailability);
router.delete('/:id', authMiddleware(), controller.deleteAvailability);

export default router;