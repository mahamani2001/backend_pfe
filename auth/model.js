import pool from '../config/db.js';
import logger from '../utils/logger.js';

// ✅ Créer un nouvel utilisateur avec X25519 uniquement
export const createUser = async (
    full_name,
    email,
    password,
    role,
    x25519PublicKey,
    specialty = null,
    adresse = null
) => {
    try {
        const { rows } = await pool.query(
            `INSERT INTO users (full_name, email, password, role, public_key, specialty, adresse)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, full_name, email, role, public_key, specialty, adresse`,
            [full_name, email, password, role, x25519PublicKey, specialty, adresse]
        );

        logger.info(`Utilisateur créé avec succès: ${email}`);
        return rows[0];
    } catch (error) {
        if (error.code === '23505') {
            logger.warn(`Email déjà utilisé: ${email}`);
            throw new Error('Cet email est déjà utilisé');
        }
        logger.error(`Erreur création utilisateur: ${error.message}`);
        throw new Error(`Erreur création utilisateur: ${error.message}`);
    }
};


// ✅ Récupérer un utilisateur par email
export const getUserByEmail = async (email) => {
    try {
        const { rows } = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );
        if (rows.length === 0) {
            logger.warn(`Utilisateur non trouvé pour l'email: ${email}`);
            return null;
        }
        return rows[0];
    } catch (error) {
        logger.error(`Erreur récupération utilisateur par email: ${error.message}`);
        throw new Error(`Erreur récupération utilisateur: ${error.message}`);
    }
};

// ✅ Récupérer un utilisateur par ID (sans RSA)
export const getUserById = async (id) => {
    try {
        const { rows } = await pool.query(
            'SELECT id, full_name, email, role, date_of_birth, gender, failed_login_attempts, lockout_until, public_key FROM users WHERE id = $1',
            [id]
        );
        if (rows.length === 0) {
            logger.warn(`Utilisateur non trouvé pour l'ID: ${id}`);
            return null;
        }
        return rows[0];
    } catch (error) {
        logger.error(`Erreur récupération utilisateur par ID: ${error.message}`);
        throw new Error(`Erreur récupération utilisateur: ${error.message}`);
    }
};

// ✅ Sauvegarder un OTP
export const saveOTP = async (userId, otp, expiresAt) => {
    try {
        const { rows } = await pool.query(
            `INSERT INTO auth_tokens (user_id, token_type, token, expires_at)
             VALUES ($1, 'otp', $2, $3) RETURNING *`,
            [userId, otp, expiresAt]
        );
        logger.info(`OTP sauvegardé pour l'utilisateur ID: ${userId}`);
        return rows[0];
    } catch (error) {
        logger.error(`Erreur sauvegarde OTP: ${error.message}`);
        throw new Error(`Erreur sauvegarde OTP: ${error.message}`);
    }
};

// ✅ Récupérer un OTP
export const getOTP = async (userId) => {
    try {
        const { rows } = await pool.query(
            `SELECT * FROM auth_tokens 
             WHERE user_id = $1 AND token_type = 'otp' 
             ORDER BY created_at DESC LIMIT 1`,
            [userId]
        );
        if (rows.length === 0) {
            logger.warn(`Aucun OTP trouvé pour l'utilisateur ID: ${userId}`);
            return null;
        }
        return rows[0];
    } catch (error) {
        logger.error(`Erreur récupération OTP: ${error.message}`);
        throw new Error(`Erreur récupération OTP: ${error.message}`);
    }
};

// ✅ Incrémenter les tentatives d'OTP
export const incrementOTPAattempts = async (otpId) => {
    try {
        const { rows } = await pool.query(
            `UPDATE auth_tokens 
             SET attempts = attempts + 1 
             WHERE id = $1 RETURNING *`,
            [otpId]
        );
        if (rows.length === 0) {
            logger.warn(`OTP non trouvé pour l'ID: ${otpId}`);
            throw new Error('OTP non trouvé');
        }
        logger.info(`Tentatives OTP incrémentées pour l'ID: ${otpId}`);
        return rows[0];
    } catch (error) {
        logger.error(`Erreur incrémentation tentatives OTP: ${error.message}`);
        throw new Error(`Erreur incrémentation tentatives OTP: ${error.message}`);
    }
};

// ✅ Supprimer un OTP
export const clearOTP = async (userId) => {
    try {
        await pool.query(
            `DELETE FROM auth_tokens 
             WHERE user_id = $1 AND token_type = 'otp'`,
            [userId]
        );
        logger.info(`OTP supprimé pour l'utilisateur ID: ${userId}`);
    } catch (error) {
        logger.error(`Erreur suppression OTP: ${error.message}`);
        throw new Error(`Erreur suppression OTP: ${error.message}`);
    }
};

// ✅ Mettre à jour le profil utilisateur
export const updateUserProfile = async (userId, date_of_birth, gender, role) => {
    try {
        const { rows } = await pool.query(
            'UPDATE users SET date_of_birth = $1, gender = $2, role = $3 WHERE id = $4 RETURNING *',
            [date_of_birth, gender, role, userId]
        );
        if (rows.length === 0) {
            logger.warn(`Utilisateur non trouvé pour l'ID: ${userId}`);
            throw new Error('Utilisateur non trouvé');
        }
        logger.info(`Profil mis à jour pour l'utilisateur ID: ${userId}`);
        return rows[0];
    } catch (error) {
        logger.error(`Erreur mise à jour profil: ${error.message}`);
        throw new Error(`Erreur mise à jour profil: ${error.message}`);
    }
};

// ✅ Sauvegarder un token de réinitialisation
export const saveResetToken = async (userId, resetToken, expiresAt) => {
    try {
        const { rows } = await pool.query(
            `INSERT INTO auth_tokens (user_id, token_type, token, expires_at)
             VALUES ($1, 'reset', $2, $3) RETURNING *`,
            [userId, resetToken, expiresAt]
        );
        logger.info(`Token de réinitialisation sauvegardé pour l'utilisateur ID: ${userId}`);
        return rows[0];
    } catch (error) {
        logger.error(`Erreur sauvegarde token de réinitialisation: ${error.message}`);
        throw new Error(`Erreur sauvegarde token de réinitialisation: ${error.message}`);
    }
};

// ✅ Mettre à jour le mot de passe
export const updatePassword = async (userId, hashedPassword) => {
    try {
        const { rows } = await pool.query(
            `UPDATE users 
             SET password = $1
             WHERE id = $2 RETURNING *`,
            [hashedPassword, userId]
        );
        if (rows.length === 0) {
            logger.warn(`Utilisateur non trouvé pour l'ID: ${userId}`);
            throw new Error('Utilisateur non trouvé');
        }

        await pool.query(
            `DELETE FROM auth_tokens 
             WHERE user_id = $1 AND token_type = 'reset'`,
            [userId]
        );
        logger.info(`Mot de passe mis à jour pour l'utilisateur ID: ${userId}`);
        return rows[0];
    } catch (error) {
        logger.error(`Erreur mise à jour mot de passe: ${error.message}`);
        throw new Error(`Erreur mise à jour mot de passe: ${error.message}`);
    }
};

// ✅ Récupérer un utilisateur par token de réinitialisation
export const getUserByResetToken = async (resetToken) => {
    try {
        const { rows } = await pool.query(
            `SELECT u.* 
             FROM users u
             JOIN auth_tokens at ON u.id = at.user_id
             WHERE at.token = $1 AND at.token_type = 'reset'`,
            [resetToken]
        );
        if (rows.length === 0) {
            logger.warn(`Aucun utilisateur trouvé pour le token de réinitialisation: ${resetToken}`);
            return null;
        }
        return rows[0];
    } catch (error) {
        logger.error(`Erreur récupération utilisateur par token de réinitialisation: ${error.message}`);
        throw new Error(`Erreur récupération utilisateur: ${error.message}`);
    }
};
