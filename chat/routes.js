import express from 'express';
import * as chatcontroller from './controller.js';
import authMiddleware from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

export default (io) => {
    const router = express.Router();

    router.get('/:appointmentId', chatcontroller.fetchMessages);
    router.post('/', authMiddleware(), chatcontroller.storeMessage);
    router.put('/:appointmentId/read', authMiddleware(), chatcontroller.markAsRead);

    router.post(
        '/upload',
        authMiddleware(),
        upload.single('file'),
        (req, res) => chatcontroller.uploadFileMessage(req, res, io)
    
    );


    router.post(
        '/messages/voice',
        upload.single('audio'),
        authMiddleware(),
        (req, res) => chatcontroller.uploadVoiceMessage(req, res, io)
    );

    return router;
};
