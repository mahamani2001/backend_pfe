// routes/messageRoutes.js
import express from 'express';
import multer from 'multer';
import { uploadVoiceMessage } from '../chat/controller.js';

const router = express.Router();

const storage = multer.diskStorage({
    destination: 'uploads/', // dossier à la racine
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + file.originalname;
        cb(null, uniqueName);
    },
});
const upload = multer({ storage });

router.post('/upload-voice', upload.single('audio'), uploadVoiceMessage);

export default router;
