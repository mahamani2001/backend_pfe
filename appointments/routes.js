// 📁 routes/appointmentRoutes.js
import express from 'express';
import * as controller from '../appointments/controller.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

router.post('/', authMiddleware(), controller.createAppointment);
router.get('/me', authMiddleware(), controller.getMyAppointments);
router.get('/available', authMiddleware(), controller.getAvailableAppointments);
router.delete('/:appointmentId', authMiddleware(), controller.cancelAppointment);
router.put('/:appointmentId/confirm', authMiddleware(), controller.confirmAppointment);
router.put('/:appointmentId/reject', authMiddleware(), controller.rejectAppointment);
router.put('/:appointmentId/consulted', authMiddleware(), controller.updateToConsulted);
router.get('/active', authMiddleware(), controller.getActiveAppointments);
router.put('/:appointmentId/reschedule', authMiddleware(), controller.rescheduleAppointment);
router.get('/available/:psychiatristId', authMiddleware(), controller.getAvailableAppointmentsByPsychiatrist);
router.post('/propose', authMiddleware(), controller.proposeAppointment);
router.put('/:appointmentId/duration', authMiddleware(), controller.updateAppointmentDuration);
router.get('/can-access/:appointmentId', authMiddleware(), controller.canAccessAppointment);
router.get('/reserved', authMiddleware(), controller.getReservedTimes);
router.put('/:appointmentId/extend', authMiddleware(), controller.extendAppointment);
router.get('/:appointmentId', controller.getAppointmentById);
router.post('/ratings', authMiddleware(), controller.ratePsychiatrist);
export default router;
