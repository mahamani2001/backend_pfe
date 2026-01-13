import admin from 'firebase-admin';
import serviceAccount from './config/firebase-service-account.json' assert { type: "json" };

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const token = 'dK9iN5YGRvAx6qU0kRtuBz:APA91bH0EXEMPLE_TOKEN_VALIDE_DONNE_PAR_DEVICE_TEST_A_UTILISER';

admin.messaging().send({
    token,
    notification: {
        title: '🔔 Test FCM réussi',
        body: 'Bravo Maha 🎉 ta notification est bien partie depuis le backend !',
    }
})
    .then(response => {
        console.log('✅ Notification envoyée:', response);
    })
    .catch(error => {
        console.error('❌ Erreur envoi:', error);
    });
