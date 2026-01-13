import pool from '../config/db.js';


// 🔸 Récupération de l’historique
export const insertQuizResult = async (userId, score, anxietyLevel) => {
    const query = `
      INSERT INTO anxiety_results (user_id, score, anxiety_level)
      VALUES ($1, $2, $3)
    `;
    await pool.query(query, [userId, score, anxietyLevel]);
};

export const getResultsByUser = async (userId) => {
    const query = `
      SELECT score AS score, anxiety_level AS category, created_at AS date
      FROM anxiety_results
      WHERE user_id = $1
      ORDER BY created_at DESC
    `;
    const { rows } = await pool.query(query, [userId]);
    return rows;
};
