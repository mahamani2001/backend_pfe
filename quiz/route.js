import express from 'express';
import { saveResult, getQuizHistoryByUser } from './controller.js';
import authMiddleware from '../middleware/auth.js';
// import { authMiddleware } from '../middlewares/auth.js'; // Optionnel

const router = express.Router();

router.post('/submit', authMiddleware(), saveResult);

// 📌 Route publique (dev uniquement, attention ⚠️)
router.get('/results/:userId', authMiddleware(), getQuizHistoryByUser);

// 🔒 Optionnel : version protégée
// router.get('/results/me', authMiddleware, getQuizHistoryMe);

export default router;
