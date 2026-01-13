// 📁 appointments/controller.js
import pool from '../config/db.js';
import * as appointmentModel from './model.js';

import { sendNotification } from '../utils/fcmService.js';


// ✅ 1. Créer un rendez-vous
export const createAppointment = async (req, res) => {
    const patientId = req.user.userId;
    const { psychiatristId, date, startTime, duration_minutes, availabilityId } = req.body;

    try {
        // Vérifier si le créneau est déjà pris
        const conflict = await pool.query(
            `SELECT 1 FROM appointments 
             WHERE psychiatrist_id = $1 AND date = $2 AND start_time = $3 
             AND status != 'cancelled'`,
            [psychiatristId, date, startTime]
        );

        if (conflict.rows.length > 0) {
            return res.status(409).json({ message: "Ce créneau est déjà réservé." });
        }

        // Insertion avec ou sans availabilityId
        const query = availabilityId
            ? `INSERT INTO appointments 
                 (patient_id, psychiatrist_id, date, start_time, duration_minutes, status, availability_id) 
               VALUES ($1, $2, $3, $4, $5, 'pending', $6) RETURNING *`
            : `INSERT INTO appointments 
                 (patient_id, psychiatrist_id, date, start_time, duration_minutes, status) 
               VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`;

        const values = availabilityId
            ? [patientId, psychiatristId, date, startTime, duration_minutes, availabilityId]
            : [patientId, psychiatristId, date, startTime, duration_minutes];

        const { rows } = await pool.query(query, values);

        res.status(201).json(rows[0]);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors de la réservation', error: err.message });
    }
};

export const isSlotTaken = async (psychiatristId, date, startTime) => {
    const { rows } = await pool.query(
        `SELECT COUNT(*) FROM appointments 
         WHERE psychiatrist_id = $1 AND date = $2 AND start_time = $3 AND status != 'cancelled'`,
        [psychiatristId, date, startTime]
    );
    return parseInt(rows[0].count) > 0;
};

export const checkAvailabilityExists = async () => {
    return true; // Placeholder inutile car plus utilisé
};


// ✅ 2. Obtenir les RDVs du patient/psychiatre
export const getMyAppointments = async (req, res) => {
    try {
        const userId = req.user.userId;
        const role = req.user.role;
        const status = req.query.status;

        const rdvs = await appointmentModel.getAppointmentsForUser(userId, role, status);
        res.status(200).json(rdvs);
    } catch (err) {
        res.status(500).json({ message: 'Erreur récupération rendez-vous', error: err.message });
    }
};

// ✅ 3. Obtenir tous les créneaux disponibles (tous psychiatres)
export const getAvailableAppointments = async (req, res) => {
    try {
        const slots = await appointmentModel.getAvailableAppointments();
        res.status(200).json(slots);
    } catch (err) {
        res.status(500).json({ message: 'Erreur récupération créneaux', error: err.message });
    }
};

// ✅ 4. Obtenir les créneaux disponibles d’un psychiatre
export const getAvailableAppointmentsByPsychiatrist = async (req, res) => {
    const { psychiatristId } = req.params;

    try {
        const query = `
        SELECT 
          a.id AS availability_id,
          TO_CHAR(a.date, 'YYYY-MM-DD') AS date,
          TO_CHAR(a.start_time, 'HH24:MI') AS start_time,
          TO_CHAR(a.end_time, 'HH24:MI') AS end_time
        FROM availability a
        WHERE a.psychiatrist_id = $1
          AND a.date >= CURRENT_DATE
          AND NOT EXISTS (
            SELECT 1 FROM appointments ap
            WHERE ap.psychiatrist_id = a.psychiatrist_id
              AND ap.date = a.date
              AND ap.start_time = a.start_time
              AND ap.status != 'cancelled'
          )
        ORDER BY a.date, a.start_time
      `;


        const { rows } = await pool.query(query, [psychiatristId]);
        res.status(200).json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Erreur récupération créneaux', error: err.message });
    }
};

// ✅ 5. Marquer comme consulté
export const updateToConsulted = async (req, res) => {
    const { appointmentId } = req.params;
    try {
        const updated = await appointmentModel.markAsConsulted(appointmentId);
        res.status(200).json(updated);
    } catch (err) {
        res.status(500).json({ message: 'Erreur mise à jour consultation', error: err.message });
    }
};

// ✅ 6. Historique de rendez-vous (consulted)
export const getHistory = async (req, res) => {
    try {
        const history = await appointmentModel.getConsultedAppointments(req.user.userId, req.user.role);
        res.status(200).json(history);
    } catch (err) {
        res.status(500).json({ message: 'Erreur historique', error: err.message });
    }
};


// ✅ 8. Obtenir les rendez-vous actifs
export const getActiveAppointments = async (req, res) => {
    const userId = req.user.userId;
    const role = req.user.role;

    try {
        const column = role === 'psychiatrist' ? 'psychiatrist_id' : 'patient_id';
        const { rows } = await appointmentModel.getActiveAppointments(column, userId);
        res.status(200).json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Erreur récupération consultations actives', error: err.message });
    }
};


// ✅ 10. Rejeter un rendez-vous
export const rejectAppointment = async (req, res) => {
    const { appointmentId } = req.params;
    try {
        const updated = await appointmentModel.updateAppointmentStatus(appointmentId, 'cancelled');
        res.status(200).json({ message: 'Rendez-vous annulé', data: updated });
    } catch (err) {
        res.status(500).json({ message: 'Erreur annulation', error: err.message });
    }
};

// ✅ 11. Reprogrammer un rendez-vous
export const rescheduleAppointment = async (req, res) => {
    const { appointmentId } = req.params;
    const { date, startTime, endTime } = req.body;

    try {
        const updated = await appointmentModel.rescheduleAppointment(
            appointmentId,
            date,
            startTime,
            endTime
        );
        res.status(200).json({ message: 'Rendez-vous reprogrammé', data: updated });
    } catch (error) {
        res.status(500).json({ message: "Erreur serveur", error: error.message });
    }
};



// controller.js
// 📁 controller.js
export const proposeAppointment = async (req, res) => {
    const patientId = req.user.userId;
    const { psychiatristId, date, startTime, duration_minutes = 30 } = req.body; // ✅ accepte duration_minutes

    if (!psychiatristId || !date || !startTime) {
        return res.status(400).json({
            message: "Champs manquants",
            error: { psychiatristId, date, startTime },
        });
    }

    try {
        const conflict = await pool.query(
            `SELECT 1 FROM appointments 
             WHERE psychiatrist_id = $1 AND date = $2 AND start_time = $3 
             AND status != 'cancelled'`,
            [psychiatristId, date, startTime]
        );

        if (conflict.rows.length > 0) {
            return res.status(409).json({ message: "Ce créneau est déjà réservé." });
        }

        // ✅ ici, on utilise duration_minutes venant du body
        const { rows } = await pool.query(
            `INSERT INTO appointments 
             (patient_id, psychiatrist_id, date, start_time, duration_minutes, status) 
             VALUES ($1, $2, $3, $4, $5, 'pending')
             RETURNING 
               id, patient_id, psychiatrist_id,
               TO_CHAR(date, 'YYYY-MM-DD') AS date,
               TO_CHAR(start_time, 'HH24:MI') AS start_time,
               duration_minutes, status, availability_id`,
            [patientId, psychiatristId, date, startTime, duration_minutes]
        );

        res.status(201).json(rows[0]);
    } catch (err) {
        console.error("❌ Erreur lors de la proposition :", err.message);
        res.status(500).json({
            message: "Erreur lors de la proposition",
            error: err.message,
        });
    }
};




// ✅ Obtenir les heures déjà réservées pour un psy à une date donnée
export const getReservedTimes = async (req, res) => {
    const { psychiatristId, date } = req.query;

    try {
        const { rows } = await pool.query(
            `SELECT start_time FROM appointments
         WHERE psychiatrist_id = $1
         AND date = $2
         AND status != 'cancelled'`,
            [psychiatristId, date]
        );

        // on renvoie les heures au format "HH:mm"
        const reservedTimes = rows.map(row =>
            row.start_time.toString().substring(0, 5)
        );

        res.status(200).json({ reserved: reservedTimes });
    } catch (err) {
        res.status(500).json({
            message: "Erreur récupération créneaux réservés",
            error: err.message,
        });
    }
};

// ✅ Contrôleur à ajouter dans appointments/controller.js
export const updateAppointmentDuration = async (req, res) => {
    const { appointmentId } = req.params;
    const { duration_minutes } = req.body;
    const userId = req.user.userId;
    const role = req.user.role;

    try {
        if (role !== 'psychiatrist') {
            return res.status(403).json({ message: "Seul un psychiatre peut modifier la durée." });
        }

        const result = await pool.query(
            'SELECT psychiatrist_id FROM appointments WHERE id = $1',
            [appointmentId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Rendez-vous introuvable." });
        }

        if (result.rows[0].psychiatrist_id !== userId) {
            return res.status(403).json({ message: "Non autorisé." });
        }

        await pool.query(
            'UPDATE appointments SET duration_minutes = $1 WHERE id = $2',
            [duration_minutes, appointmentId]
        );

        res.status(200).json({ message: "Durée mise à jour avec succès." });
    } catch (err) {
        res.status(500).json({ message: "Erreur serveur.", error: err.message });
    }


};
//notifications 


export const confirmAppointment = async (req, res) => {
    const { appointmentId } = req.params;

    try {
        const updated = await appointmentModel.updateAppointmentStatus(appointmentId, 'confirmed');

        const { rows } = await pool.query(
            `SELECT u.fcm_token FROM users u WHERE u.id = $1`,
            [updated.patient_id]
        );

        const fcmToken = rows[0]?.fcm_token;
        if (fcmToken) {
            await sendNotification(
                fcmToken,
                'Rendez-vous confirmé',
                'Votre consultation a été confirmée.'
            );
        }

        res.status(200).json({ message: 'Rendez-vous confirmé', data: updated });
    } catch (err) {
        res.status(500).json({ message: 'Erreur confirmation', error: err.message });
    }
};

export const getAppointmentById = async (req, res) => {
    const { appointmentId } = req.params;
    try {
        const { rows } = await pool.query(
            `SELECT 
                TO_CHAR(date, 'YYYY-MM-DD') AS date,
                TO_CHAR(start_time, 'HH24:MI:SS') AS start_time,
                duration_minutes 
             FROM appointments 
             WHERE id = $1`,
            [appointmentId]
        );

        if (rows.length === 0) return res.status(404).json({ message: 'Not found' });
        res.status(200).json(rows[0]);
    } catch (e) {
        res.status(500).json({ message: 'Erreur serveur' });
    }
};


// ✅ 7. Annuler un rendez-vous
export const cancelAppointment = async (req, res) => {
    const { appointmentId } = req.params;

    try {
        const { rows } = await pool.query(
            `SELECT patient_id FROM appointments WHERE id = $1`,
            [appointmentId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Rendez-vous introuvable' });
        }

        const patientId = rows[0].patient_id;

        const userQuery = await pool.query(
            `SELECT fcm_token FROM users WHERE id = $1`,
            [patientId]
        );

        const fcmToken = userQuery.rows[0]?.fcm_token;
        if (fcmToken) {
            await sendNotification(
                fcmToken,
                'Rendez-vous annulé',
                'Votre rendez-vous a été annulé.'
            );
        }

        await appointmentModel.cancelAppointment(appointmentId);

        return res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Erreur annulation', error: err.message });
    }
};


export const extendAppointment = async (req, res) => {
    const { appointmentId } = req.params;
    const { extraMinutes } = req.body;

    try {
        // 1️⃣ Met à jour la durée dans la BDD
        await pool.query(
            `UPDATE appointments SET duration_minutes = duration_minutes + $1 WHERE id = $2`,
            [extraMinutes, appointmentId]
        );

        // 2️⃣ Récupère les IDs du patient et psy
        const { rows } = await pool.query(
            'SELECT patient_id, psychiatrist_id FROM appointments WHERE id = $1',
            [appointmentId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'RDV introuvable' });
        }

        const { patient_id, psychiatrist_id } = rows[0];
        const io = getSocketIOInstance();

        // 3️⃣ Notifie uniquement le **patient** si c’est le psy qui prolonge
        const targetUserId = req.user.userId === psychiatrist_id ? patient_id : psychiatrist_id;

        const socketId = connectedUsers.get(targetUserId);
        if (socketId) {
            io.to(socketId).emit('duration_extended', {
                appointmentId: parseInt(appointmentId),
                extraMinutes: parseInt(extraMinutes),
            });
        }

        res.status(200).json({ message: 'Durée prolongée' });
    } catch (err) {
        console.error("❌ Erreur prolongation :", err.message);
        res.status(500).json({ message: 'Erreur serveur', error: err.message });
    }
};


export const canAccessAppointment = async (req, res) => {
    const { appointmentId } = req.params;

    try {
        const { rows } = await pool.query(
            `SELECT * FROM appointments WHERE id = $1`,
            [appointmentId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'RDV introuvable' });
        }

        const { date, start_time, duration_minutes, status } = rows[0];

        // 📅 On reconstruit la vraie Date locale sans passer par UTC
        const appointmentDate = new Date(date); // C'est un objet Date

        const year = appointmentDate.getFullYear();
        const month = appointmentDate.getMonth(); // attention, janvier = 0
        const day = appointmentDate.getDate();

        const hour = parseInt(start_time.split(':')[0]);
        const minute = parseInt(start_time.split(':')[1]);

        // ✅ Start et End créés sans problème UTC
        const startDateTime = new Date(year, month, day, hour, minute, 0);
        const endDateTime = new Date(startDateTime.getTime() + duration_minutes * 60000);

        const now = new Date();

        const access = status === 'confirmed' && now >= startDateTime && now <= endDateTime;

        console.log("📅 Start:", startDateTime.toString());
        console.log("🔚 End:", endDateTime.toString());
        console.log("🕒 Now:", now.toString());
        console.log("✅ Access:", access);

        if (access) {
            return res.status(200).json({ access: true });
        } else {
            return res.status(403).json({ access: false });
        }
    } catch (error) {
        console.error("Erreur dans canAccessAppointment:", error);
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};
export const ratePsychiatrist = async (req, res) => {
    const { psychiatristId, appointmentId, rating } = req.body;
    const patientId = req.user.userId;

    // Vérifie s'il a déjà noté
    const existing = await pool.query(`
      SELECT * FROM ratings WHERE appointment_id = $1 AND patient_id = $2
    `, [appointmentId, patientId]);

    if (existing.rows.length > 0) {
        return res.status(400).json({ message: 'Déjà noté' });
    }

    await pool.query(`
      INSERT INTO ratings (psychiatrist_id, patient_id, appointment_id, rating)
      VALUES ($1, $2, $3, $4)
    `, [psychiatristId, patientId, appointmentId, rating]);

    const { rows } = await pool.query(`
      SELECT AVG(rating) AS avg FROM ratings WHERE psychiatrist_id = $1
    `, [psychiatristId]);

    const avgRating = parseFloat(rows[0].avg).toFixed(1);

    await pool.query(`
      UPDATE users SET rating = $1 WHERE id = $2
    `, [avgRating, psychiatristId]);

    res.status(200).json({ message: 'Note enregistrée', avgRating });
};
