import pool from '../config/db.js';

export const createAvailability = async (psychiatristId, date, startTime, endTime) => {
    const { rows } = await pool.query(
        `INSERT INTO availability (psychiatrist_id, date, start_time, end_time)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [psychiatristId, date, startTime, endTime]
    );
    return rows[0].id; // ✅ Corrigé ici
};

export const getAvailabilityByPsychiatrist = async (psyId) => {
    const { rows } = await pool.query(
        `SELECT * FROM availability WHERE psychiatrist_id = $1 ORDER BY date, start_time`,
        [psyId]
    );
    return rows;
};

export const deleteAvailability = async (id) => {
    await pool.query(`DELETE FROM availability WHERE id = $1`, [id]);
};