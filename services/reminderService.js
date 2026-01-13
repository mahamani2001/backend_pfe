import cron from 'node-cron';
import pool from '../config/db.js';
import { sendReminders } from '../notification/controller.js';

cron.schedule('* * * * *', async () => {
    const now = new Date();
    const in15min = new Date(now.getTime() + 15 * 60000);
    const dateStr = in15min.toISOString().split('T')[0];
    const timeStr = in15min.toTimeString().substring(0, 5); // format "HH:mm"

    const { rows } = await pool.query(`
    SELECT a.id, a.patient_id, a.start_time, a.date, u.full_name
    FROM appointments a
    JOIN users u ON u.id = a.psychiatrist_id
    WHERE a.date = $1 AND TO_CHAR(a.start_time, 'HH24:MI') = $2 AND a.status = 'confirmed'
  `, [dateStr, timeStr]);

    for (const rdv of rows) {
        await sendReminders(
            rdv.patient_id,
            "Rappel de rendez-vous",
            `Votre rendez-vous avec Dr. ${rdv.full_name} commence dans 15 minutes.`
        );
    }
});
