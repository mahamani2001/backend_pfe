import pool from '../config/db.js';

export const saveMessage = async ({
  appointmentId,
  senderId,
  receiverId,
  iv = '',
  ciphertext = '',
  tag = '',
  status = 'sent',
  type = 'text',
  fileName = null,
  duration = null,
}) => {
  const result = await pool.query(
    `INSERT INTO messages (
      appointment_id, sender_id, receiver_id,
      iv, ciphertext, tag, status,
      type, file_name, duration, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
    RETURNING *`,
    [
      appointmentId,
      senderId,
      receiverId,
      iv,
      ciphertext,
      tag,
      status,
      type,
      fileName,
      duration,
    ]
  );

  return result.rows[0];
};

export const getMessagesByAppointment = async (appointmentId) => {
  const query = `
    SELECT * FROM messages
    WHERE appointment_id = $1
    ORDER BY created_at ASC;
  `;
  const { rows } = await pool.query(query, [appointmentId]);
  return rows;
};
