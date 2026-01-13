import pool from '../config/db.js';
import logger from '../utils/logger.js';

const checkPermission = (requiredPermission) => async (req, res, next) => {
    try {
        const userRole = req.user.role;

        const { rows } = await pool.query(
            `SELECT * FROM permissions 
             WHERE role = $1 AND permission = $2`,
            [userRole, requiredPermission]
        );

        if (rows.length === 0) {
            logger.warn(`Accès refusé - Permission manquante: role=${userRole}, permission=${requiredPermission}`);
            return res.status(403).json({ message: `Accès refusé : permission '${requiredPermission}' requise` });
        }

        next();
    } catch (error) {
        logger.error(`Erreur lors de la vérification des permissions: ${error.message}`);
        return res.status(500).json({ message: 'Erreur lors de la vérification des permissions', error: error.message });
    }
};

export default checkPermission;