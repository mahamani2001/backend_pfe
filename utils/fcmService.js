// 📁 utils/fcmService.js
import admin from '../config/firebase.js';

export const sendNotification = async (fcmToken, title, body) => {
    const message = {
        notification: {
            title,
            body,
        },
        token: fcmToken,
    };

    try {
        const response = await admin.messaging().send(message);
        console.log('✅ Notification envoyée:', response);
    } catch (err) {
        console.error('❌ Erreur envoi FCM :', err.message);
    }
};
