import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { getContacts } from './controller.js';

const router = express.Router();

// 🔐 Récupérer uniquement les personnes avec qui j'ai déjà discuté
router.get('/contacts', authMiddleware(), getContacts);

export default router;
