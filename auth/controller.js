import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import pool from '../config/db.js';
import { validateInput } from '../utils/validateInput.js';
import * as userModel from './model.js';
import { sendOTPEmail, sendResetEmail } from '../utils/email.js';
import logger from '../utils/logger.js';
import { generateX25519KeyPair } from '../utils/x25519.js'; // au début du fichier
import { getUserById } from './model.js';

// Générer un OTP à 6 chiffres
const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

// Générer un token de réinitialisation
const generateResetToken = (userId) => {
    return jwt.sign(
        { userId, step: 'password_reset' },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );
};

// Inscription (patients uniquement)
export const register = async (req, res) => {
    const { full_name, email, password } = req.body;

    try {
        const validation = validateInput({ full_name, email, password }, { isRegister: true });
        if (!validation.isValid) {
            logger.warn(`Échec de l'inscription - Validation échouée: ${validation.message}`);
            return res.status(400).json({ message: validation.message });
        }

        const { sanitizedData } = validation;

        const existingUser = await userModel.getUserByEmail(sanitizedData.email);
        if (existingUser) {
            return res.status(400).json({ message: 'Email déjà utilisé' });
        }

        const hashedPassword = await bcrypt.hash(sanitizedData.password, 10);

        // ✅ GÉNÉRATION RSA AUTOMATIQUE
        const { publicKey, privateKey } = generateX25519KeyPair


        const newUser = await userModel.createUser(
            sanitizedData.full_name,
            sanitizedData.email,
            hashedPassword,
            'patient',
            publicKey
        );


        const token = jwt.sign({ userId: newUser.id, role: newUser.role, full_name: newUser.full_name }, process.env.JWT_SECRET, { expiresIn: '1h' });

        return res.status(201).json({ user: newUser, token });
    } catch (error) {
        logger.error(`Erreur lors de l'inscription pour ${email}: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};

// Création d'utilisateur par un admin
export const createUser = async (req, res) => {
    const { full_name, email, password, role } = req.body;


    try {
        const validation = validateInput({ full_name, email, password, role }, { isAdminCreate: true });
        if (!validation.isValid) {
            logger.warn(`Échec de la création d'utilisateur par admin - Validation échouée: ${validation.message}`);
            return res.status(400).json({ message: validation.message });
        }

        if (!public_key) {
            logger.warn(`Échec de la création d'utilisateur - Clé publique manquante: ${email}`);
            return res.status(400).json({ message: 'Clé publique requise' });
        }

        const { sanitizedData } = validation;
        const existingUser = await userModel.getUserByEmail(sanitizedData.email);
        if (existingUser) {
            logger.warn(`Échec de la création d'utilisateur par admin - Email déjà utilisé: ${sanitizedData.email}`);
            return res.status(400).json({ message: 'Email déjà utilisé' });
        }

        const hashedPassword = await bcrypt.hash(sanitizedData.password, 10);
        const { publicKey, privateKey } = generateRSAKeyPair();

        const newUser = await userModel.createUser(
            sanitizedData.full_name,
            sanitizedData.email,
            hashedPassword,
            sanitizedData.role,
            publicKey,
            privateKey
        );


        const token = jwt.sign(
            { userId: newUser.id, role: newUser.role, full_name: newUser.full_name },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        logger.info(`Utilisateur créé par admin avec succès: ${newUser.id} (${newUser.email})`);
        return res.status(201).json({ user: newUser, token });
    } catch (error) {
        logger.error(`Erreur lors de la création d'utilisateur par admin pour ${email}: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};

// Connexion
export const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const validation = validateInput({ email, password });
        if (!validation.isValid) {
            logger.warn(`Échec de la connexion - Validation échouée: ${validation.message}`);
            return res.status(400).json({ message: validation.message });
        }

        const { sanitizedData } = validation;
        const user = await userModel.getUserByEmail(sanitizedData.email);
        if (!user) {
            logger.warn(`Échec de la connexion - Utilisateur non trouvé: ${sanitizedData.email}`);
            return res.status(401).json({ message: 'Identifiants incorrects' });
        }

        if (user.lockout_until && new Date() < new Date(user.lockout_until)) {
            logger.warn(`Échec de la connexion - Compte verrouillé: ${user.id} (${user.email})`);
            return res.status(403).json({ message: 'Compte verrouillé. Réessayez plus tard.' });
        }

        if (!(await bcrypt.compare(sanitizedData.password, user.password))) {
            const newAttempts = user.failed_login_attempts + 1;
            if (newAttempts >= 5) {
                const lockoutUntil = new Date(Date.now() + 15 * 60 * 1000);
                await pool.query(
                    `UPDATE users SET failed_login_attempts = $1, lockout_until = $2 WHERE id = $3;`,
                    [newAttempts, lockoutUntil, user.id]
                );
                logger.warn(`Compte verrouillé après 5 tentatives échouées: ${user.id} (${user.email})`);
                return res.status(403).json({ message: 'Trop de tentatives échouées. Compte verrouillé pendant 15 minutes.' });
            } else {
                await pool.query(
                    `UPDATE users SET failed_login_attempts = $1 WHERE id = $2;`,
                    [newAttempts, user.id]
                );
            }
            logger.warn(`Échec de la connexion - Mot de passe incorrect: ${user.id} (${user.email})`);
            return res.status(401).json({ message: 'Identifiants incorrects' });
        }

        await pool.query(
            `UPDATE users SET failed_login_attempts = 0, lockout_until = NULL WHERE id = $1;`,
            [user.id]
        );

        const otp = generateOTP();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

        logger.info(`Génération OTP pour l'utilisateur ${user.id}: OTP=${otp}, expiresAt=${expiresAt}`);

        await userModel.saveOTP(user.id, otp, expiresAt);

        await sendOTPEmail(user.email, otp);

        const tempToken = jwt.sign(
            { userId: user.id, step: 'otp_verification' },
            process.env.JWT_SECRET,
            { expiresIn: '10m' }
        );

        logger.info(`OTP envoyé à l'utilisateur ${user.id} (${user.email})`);
        return res.json({
            message: 'OTP envoyé à votre email. Veuillez vérifier.',
            tempToken,
            twoFactorRequired: true
        });
    } catch (error) {
        logger.error(`Erreur dans login pour ${email}: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};

// Vérification de l'OTP
export const verifyOTP = async (req, res) => {
    try {
        const { tempToken, otp } = req.body;

        if (!tempToken || !otp) {
            logger.warn(`Échec de la vérification OTP - Champs manquants`);
            return res.status(400).json({ message: 'Token temporaire et OTP requis' });
        }

        let decoded;
        try {
            decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        } catch (error) {
            logger.warn(`Échec de la vérification OTP - Token temporaire invalide: ${error.message}`);
            return res.status(401).json({ message: 'Token temporaire invalide ou expiré' });
        }

        if (decoded.step !== 'otp_verification') {
            logger.warn(`Échec de la vérification OTP - Token invalide pour OTP`);
            return res.status(400).json({ message: 'Token invalide pour la vérification OTP' });
        }

        const user = await userModel.getUserById(decoded.userId);
        if (!user) {
            logger.warn(`Échec de la vérification OTP - Utilisateur non trouvé: ${decoded.userId}`);
            return res.status(400).json({ message: 'Utilisateur non trouvé' });
        }

        const otpData = await userModel.getOTP(user.id);
        if (!otpData) {
            logger.warn(`Échec de la vérification OTP - Aucun OTP en attente: ${user.id}`);
            return res.status(400).json({ message: 'Aucun OTP en attente' });
        }

        if (new Date() > new Date(otpData.expires_at)) {
            logger.warn(`Échec de la vérification OTP - OTP expiré: ${user.id}`);
            return res.status(400).json({ message: 'OTP expiré' });
        }

        if (otpData.attempts >= 5) {
            await userModel.clearOTP(user.id);
            logger.warn(`Échec de la vérification OTP - Trop de tentatives: ${user.id}`);
            return res.status(400).json({ message: 'Trop de tentatives. OTP invalidé.' });
        }

        if (otpData.token !== otp) {
            await userModel.incrementOTPAattempts(otpData.id);
            logger.warn(`Échec de la vérification OTP - OTP incorrect: ${user.id}`);
            return res.status(400).json({ message: 'OTP incorrect' });
        }

        await userModel.clearOTP(user.id);

        const token = jwt.sign(
            { userId: user.id, role: user.role, full_name: user.full_name },
            process.env.JWT_SECRET,
            { expiresIn: '4h' }
        );

        const refreshToken = crypto.randomBytes(32).toString('hex');
        const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.query(
            `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3);`,
            [user.id, refreshToken, refreshExpiresAt]
        );

        logger.info(`Connexion réussie pour l'utilisateur ${user.id} (${user.email})`);
        return res.json({
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                full_name: user.full_name,
            },
            token,
            refreshToken,

        });
    } catch (error) {
        logger.error(`Erreur lors de la vérification de l’OTP: ${error.message}`);
        return res.status(500).json({ message: 'Erreur lors de la vérification de l’OTP', error: error.message });
    }
};

export const updatePublicKey = async (req, res) => {
    try {
        const userId = req.user.userId;
        const { publicKey } = req.body;

        if (!publicKey || typeof publicKey !== 'string') {
            return res.status(400).json({ message: "Clé publique invalide ou manquante" });
        }

        await pool.query(
            'UPDATE users SET public_key = $1 WHERE id = $2',
            [publicKey, userId]
        );

        return res.status(200).json({ message: "Clé publique mise à jour avec succès" });
    } catch (error) {
        console.error("❌ Erreur updatePublicKey:", error.message);
        return res.status(500).json({ message: "Erreur serveur", error: error.message });
    }
};


// ✅ Récupérer la clé publique d'un autre utilisateur
export const getPublicKey = async (req, res) => {
    try {
        const { userId } = req.params;

        const result = await pool.query(
            'SELECT public_key FROM users WHERE id = $1',
            [userId]
        );

        if (result.rows.length === 0 || !result.rows[0].public_key) {
            return res.status(404).json({ message: "Clé publique non trouvée" });
        }

        return res.status(200).json({ publicKey: result.rows[0].public_key });
    } catch (error) {
        console.error("❌ Erreur getPublicKey:", error.message);
        return res.status(500).json({ message: "Erreur serveur", error: error.message });
    }
};

// Demander une réinitialisation de mot de passe
export const requestPasswordReset = async (req, res) => {
    const { email } = req.body;

    try {
        const validation = validateInput({ email });
        if (!validation.isValid) {
            logger.warn(`Échec de la demande de réinitialisation - Validation échouée: ${validation.message}`);
            return res.status(400).json({ message: validation.message });
        }

        const { sanitizedData } = validation;
        const user = await userModel.getUserByEmail(sanitizedData.email);
        if (!user) {
            logger.warn(`Échec de la demande de réinitialisation - Utilisateur non trouvé: ${sanitizedData.email}`);
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        const resetToken = generateResetToken(user.id);
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

        await userModel.saveResetToken(user.id, resetToken, expiresAt);

        const resetLink = `http://localhost:3000/reset-password?token=${resetToken}`;
        await sendResetEmail(user.email, resetLink);

        logger.info(`Email de réinitialisation envoyé à l'utilisateur ${user.id} (${user.email})`);
        return res.status(200).json({ message: 'Email de réinitialisation envoyé' });
    } catch (error) {
        logger.error(`Erreur lors de la demande de réinitialisation pour ${email}: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};

// Réinitialiser le mot de passe
export const resetPassword = async (req, res) => {
    const { token, newPassword } = req.body;

    try {
        const validation = validateInput({ password: newPassword });
        if (!validation.isValid) {
            logger.warn(`Échec de la réinitialisation - Validation échouée: ${validation.message}`);
            return res.status(400).json({ message: validation.message });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            logger.warn(`Échec de la réinitialisation - Token invalide: ${error.message}`);
            return res.status(401).json({ message: 'Token invalide ou expiré' });
        }

        if (decoded.step !== 'password_reset') {
            logger.warn(`Échec de la réinitialisation - Token invalide pour réinitialisation`);
            return res.status(400).json({ message: 'Token invalide pour la réinitialisation' });
        }

        const user = await userModel.getUserByResetToken(token);
        if (!user) {
            logger.warn(`Échec de la réinitialisation - Utilisateur non trouvé pour le token`);
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        const tokenData = await pool.query(
            `SELECT expires_at FROM auth_tokens WHERE token = $1 AND token_type = 'reset'`,
            [token]
        );
        if (new Date() > new Date(tokenData.rows[0].expires_at)) {
            logger.warn(`Échec de la réinitialisation - Token expiré: ${user.id}`);
            return res.status(400).json({ message: 'Token de réinitialisation expiré' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const updatedUser = await userModel.updatePassword(user.id, hashedPassword);

        logger.info(`Mot de passe réinitialisé avec succès pour l'utilisateur ${user.id} (${user.email})`);
        return res.status(200).json({ message: 'Mot de passe réinitialisé avec succès', user: updatedUser });
    } catch (error) {
        logger.error(`Erreur lors de la réinitialisation: ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};


export const refreshToken = async (req, res) => {
    const { refreshToken } = req.body;

    try {
        if (!refreshToken) {
            logger.warn(`Échec du rafraîchissement - Refresh token manquant`);
            return res.status(400).json({ message: 'Refresh token requis' });
        }

        const result = await pool.query(
            `SELECT user_id, expires_at FROM refresh_tokens WHERE token = $1;`,
            [refreshToken]
        );
        const tokenData = result.rows[0];

        if (!tokenData) {
            logger.warn(`Échec du rafraîchissement - Refresh token invalide`);
            return res.status(403).json({ message: 'Refresh token invalide' });
        }

        if (new Date() > new Date(tokenData.expires_at)) {
            await pool.query(`DELETE FROM refresh_tokens WHERE token = $1;`, [refreshToken]);
            logger.warn(`Échec du rafraîchissement - Refresh token expiré`);
            return res.status(403).json({ message: 'Refresh token expiré' });
        }

        const user = await userModel.getUserById(tokenData.user_id);
        if (!user) {
            logger.warn(`Échec du rafraîchissement - Utilisateur non trouvé: ${tokenData.user_id}`);
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        const newToken = jwt.sign(
            { userId: user.id, role: user.role, full_name: user.full_name, },
            process.env.JWT_SECRET,
            {
                expiresIn: '365d'
            }
        );

        logger.info(`Token rafraîchi avec succès pour l'utilisateur ${user.id} (${user.email})`);
        return res.json({ token: newToken, refreshToken });
    } catch (error) {
        logger.error(`Erreur lors du rafraîchissement du token: ${error.message}`);
        return res.status(500).json({ message: 'Erreur lors du rafraîchissement du token', error: error.message });
    }
};

// Déconnexion
export const logout = async (req, res) => {
    const { refreshToken } = req.body;

    try {
        if (!refreshToken) {
            logger.warn(`Échec de la déconnexion - Refresh token manquant`);
            return res.status(400).json({ message: 'Refresh token requis' });
        }

        await pool.query(
            `DELETE FROM refresh_tokens WHERE token = $1;`,
            [refreshToken]
        );

        logger.info(`Déconnexion réussie - Refresh token supprimé`);
        return res.status(200).json({ message: 'Déconnexion réussie' });
    } catch (error) {
        logger.error(`Erreur lors de la déconnexion: ${error.message}`);
        return res.status(500).json({ message: 'Erreur lors de la déconnexion', error: error.message });
    }
};






export const saveFCMToken = async (req, res) => {
    const userId = req.user.userId;
    const { token } = req.body;

    try {
        await pool.query(
            'UPDATE users SET fcm_token = $1 WHERE id = $2',
            [token, userId]
        );
        res.status(200).json({ message: 'Token FCM enregistré' });
    } catch (err) {
        res.status(500).json({ message: 'Erreur token', error: err.message });
    }
};



// 📁 backend/auth/controller.js (ajouter ou modifier les fonctions pour X25519

// ✅ Récupérer la clé publique X25519 d'un utilisateur
// auth/controller.js



export const savePublicKey = async (req, res) => {
    const { userId, publicKey } = req.body;
    try {
        await pool.query(
            'UPDATE users SET public_key = $1 WHERE id = $2',
            [publicKey, userId]
        );
        res.status(200).json({ message: 'Clé publique sauvegardée' });
    } catch (err) {
        res.status(500).json({ error: 'Erreur sauvegarde clé' });
    }
};

// ✅ Récupérer la liste des utilisateurs/psychiatres
export const getPsy = async (req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, full_name, email, specialty, adresse 
             FROM users 
             WHERE role = 'psychiatrist'`
        );
        return res.status(200).json({ users: rows });
    } catch (error) {
        logger.error(`Erreur lors de la récupération des utilisateurs : ${error.message}`);
        return res.status(500).json({ message: 'Erreur serveur' });
    }
};


