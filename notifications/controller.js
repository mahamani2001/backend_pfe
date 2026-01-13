// 📁 notifications/controller.js
import pool from '../config/db.js';
import admin from '../config/firebase.js';

export const sendReminders = async () => {
    const now = new Date();
    now.setHours(now.getHours() + 2); // 🔥 ajouter +2h pour fuseau Tunis/TZ actuelle
    const nowUTC = new Date(now.toISOString().slice(0, 16));

    const currentDate = nowUTC.toISOString().split('T')[0];
    const currentTime = nowUTC.toISOString().split('T')[1].slice(0, 5); // HH:mm

    console.log('⏰ [RAPPEL] Exécution du cron job');
    console.log('📅 Date recherchée :', currentDate);
    console.log('🕒 Heure recherchée :', currentTime);

    try {
        const { rows } = await pool.query(`
            SELECT a.*, u.fcm_token
            FROM appointments a
            JOIN users u ON u.id = a.patient_id
            WHERE a.status = 'confirmed'
              AND a.date = $1
              AND TO_CHAR(a.start_time, 'HH24:MI') = $2
        `, [currentDate, currentTime]);

        console.log(`🔍 RDVs trouvés : ${rows.length}`);

        for (const row of rows) {
            console.log(`🔔 Préparation notification pour patient ID ${row.patient_id} à ${row.start_time}`);

            if (!row.fcm_token) {
                console.log(`⚠️ Aucun token FCM pour l'utilisateur ${row.patient_id}`);
                continue;
            }

            await admin.messaging().send({
                token: row.fcm_token,
                notification: {
                    title: 'Rappel de consultation',
                    body: `Votre consultation commence bientôt à ${currentTime}`,
                },
            });

            console.log(`✅ Notification envoyée au patient ID ${row.patient_id}`);
        }
    } catch (err) {
        console.error('❌ Erreur lors de l’envoi des rappels :', err.message);
    }
};
