import pool from '../config/db.js';

export const createAppointment = async (patientId, psychiatristId, date, startTime, durationMinutes = 30) => {
    const { rows } = await pool.query(
        `INSERT INTO appointments (patient_id, psychiatrist_id, date, start_time, duration_minutes, status)
         VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING 
         RETURNING 
     id, patient_id, psychiatrist_id,
     TO_CHAR(date, 'YYYY-MM-DD') AS date,
     TO_CHAR(start_time, 'HH24:MI') AS start_time,
     duration_minutes`,
        [patientId, psychiatristId, date, startTime, durationMinutes]
    );
    return rows[0];
};

export const isSlotTaken = async (psychiatristId, date, startTime) => {
    const { rows } = await pool.query(
        `SELECT COUNT(*) FROM appointments 
         WHERE psychiatrist_id = $1 AND date = $2 AND start_time = $3 AND status != 'cancelled'`,
        [psychiatristId, date, startTime]
    );
    return parseInt(rows[0].count) > 0;
};

export const checkAvailabilityExists = async (availabilityId, psychiatristId) => {
    const { rows } = await pool.query(
        `SELECT * FROM availability WHERE id = $1 AND psychiatrist_id = $2`,
        [availabilityId, psychiatristId]
    );
    return rows.length > 0;
};

export const getAppointmentsForUser = async (userId, role, status) => {
    const column = role === 'psychiatrist' ? 'psychiatrist_id' : 'patient_id';
    const joinColumn = role === 'psychiatrist' ? 'a.patient_id' : 'a.psychiatrist_id';
    const nameAlias = role === 'psychiatrist' ? 'patient_name' : 'psychiatrist_name';

    let query = `
      SELECT 
        a.id, a.patient_id, a.psychiatrist_id,
        TO_CHAR(a.date, 'YYYY-MM-DD') AS date,
        TO_CHAR(a.start_time, 'HH24:MI') AS start_time,
        a.status, a.duration_minutes, a.availability_id,
        u.full_name AS ${nameAlias}
      FROM appointments a
      LEFT JOIN users u ON u.id = ${joinColumn}
      WHERE a.${column} = $1
    `;

    const values = [userId];

    if (status) {
        query += ` AND a.status = $2`;
        values.push(status);
    }

    query += ` ORDER BY a.date, a.start_time`;

    const { rows } = await pool.query(query, values);
    return rows;
};





export const markAsConsulted = async (appointmentId) => {
    const { rows } = await pool.query(
        `UPDATE appointments SET status = 'consulted' WHERE id = $1 RETURNING *`,
        [appointmentId]
    );
    return rows[0];
};


export const getConsultedAppointments = async (userId, role) => {
    const column = role === 'psychiatrist' ? 'psychiatrist_id' : 'patient_id';
    const { rows } = await pool.query(
        `SELECT * FROM appointments WHERE ${column} = $1 AND status = 'consulted' ORDER BY date DESC`,
        [userId]
    );
    return rows;
};

export const updateAppointmentStatus = async (appointmentId, newStatus) => {
    const { rows } = await pool.query(
        `UPDATE appointments SET status = $1 WHERE id = $2 RETURNING *`,
        [newStatus, appointmentId]
    );
    return rows[0];
};


export const cancelAppointment = async (appointmentId) => {
    await pool.query(`UPDATE appointments SET status = 'cancelled' WHERE id = $1`, [appointmentId]);
};

export const getActiveAppointments = async (column, userId) => {
    const { rows } = await pool.query(
        `SELECT * FROM appointments 
         WHERE ${column} = $1 AND status = 'active' 
         ORDER BY date, start_time`,
        [userId]
    );
    return rows;
};

export const confirmAppointment = async (req, res) => {
    const { appointmentId } = req.params;
    try {
        const updated = await appointmentModel.updateAppointmentStatus(appointmentId, 'confirmed');
        res.status(200).json({ message: 'Rendez-vous confirmé', data: updated });
    } catch (err) {
        res.status(500).json({ message: 'Erreur confirmation', error: err.message });
    }
};


export const rejectAppointment = async (req, res) => {
    const { appointmentId } = req.params;
    try {
        const updated = await appointmentModel.updateAppointmentStatus(appointmentId, 'cancelled');
        res.status(200).json({ message: 'Rendez-vous annulé', data: updated });
    } catch (err) {
        res.status(500).json({ message: 'Erreur annulation', error: err.message });
    }
};

export const rescheduleAppointment = async (
    appointmentId,
    date,
    startTime
) => {
    const result = await pool.query(
        `
      UPDATE appointments
      SET date = $1, start_time = $2, status = 'pending'
      WHERE id = $3
      RETURNING 
        id, patient_id, psychiatrist_id,
        TO_CHAR(date, 'YYYY-MM-DD') AS date,
        TO_CHAR(start_time, 'HH24:MI') AS start_time,
        duration_minutes,
        status;
      `,
        [date, startTime, appointmentId]
    );

    return result.rows[0];
};

