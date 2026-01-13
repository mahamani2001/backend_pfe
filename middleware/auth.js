import jwt from 'jsonwebtoken';
import logger from '../utils/logger.js';

const authMiddleware = (requiredRole) => (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn('Token manquant dans la requête');
        return res.status(401).json({ message: 'Token requis' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;

        if (requiredRole && decoded.role !== requiredRole) {
            logger.warn(`Accès refusé: role=${decoded.role}, requis=${requiredRole}`);
            return res.status(403).json({ message: `Accès réservé aux ${requiredRole}s` });
        }

        next();
    } catch (error) {
        logger.error(`Erreur vérification token: ${error.message}`);
        return res.status(401).json({ message: 'Token invalide ou expiré' });
    }
};

export default authMiddleware;