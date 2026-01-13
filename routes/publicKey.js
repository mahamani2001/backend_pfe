import express from 'express';
const router = express.Router();
import db from '../config/db.js'; // ton fichier de connexion PostgreSQL

// Route POST pour enregistrer la clé publique
router.post('/save', async (req, res) => {
    const { userId, publicKey } = req.body;

    try {
        await db.query(
            'UPDATE users SET public_key = $1 WHERE id = $2',
            [publicKey, userId]
        );
        res.status(200).json({ message: 'Clé publique enregistrée avec succès.' });
    } catch (error) {
        console.error('Erreur lors de l’enregistrement de la clé publique :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

export default router;
