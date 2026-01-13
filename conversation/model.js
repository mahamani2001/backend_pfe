import pool from '../config/db.js';
import logger from '../utils/logger.js';

// 🔍 Récupérer les utilisateurs avec qui j'ai déjà une conversation
export const getConversationContacts = async (userId, targetRole) => {
    try {
        const { rows } = await pool.query(
            `
      SELECT DISTINCT u.id, u.full_name, u.email, u.role
      FROM conversations c
      JOIN users u ON 
        (u.id = c.user1_id OR u.id = c.user2_id)
      WHERE
        (c.user1_id = $1 OR c.user2_id = $1)
        AND u.id != $1
        AND u.role = $2
      `,
            [userId, targetRole]
        );
        return rows;
    } catch (error) {
        logger.error(`❌ Erreur getConversationContacts: ${error.message}`);
        throw error;
    }
};
