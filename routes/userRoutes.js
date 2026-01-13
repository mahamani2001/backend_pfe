/* import express from 'express';
import pool from '../config/db.js';
import authMiddleware from '../middleware/auth.js';
import logger from '../utils/logger.js';

const router = express.Router();

// Endpoint pour récupérer la clé publique d'un utilisateur
router.get('/:id/publicKey', authMiddleware(), async (req, res) => {
    const userId = parseInt(req.params.id, 10);

    try {
        if (isNaN(userId)) {
            logger.warn(`ID utilisateur invalide: ${req.params.id}`);
            return res.status(400).json({ message: 'ID utilisateur invalide' });
        }

        const result = await pool.query(
            'SELECT public_key FROM users WHERE id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            logger.warn(`Utilisateur non trouvé: ${userId}`);
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        const publicKey = result.rows[0].public_key;
        if (!publicKey) {
            logger.warn(`Clé publique non trouvée pour l'utilisateur: ${userId}`);
            return res.status(404).json({ message: 'Clé publique non trouvée' });
        }

        return res.status(200).json({ publicKey });
    } catch (error) {
        logger.error(`Erreur lors de la récupération de la clé publique: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
});

export default router; */