import express from 'express';
import authRoutes from './auth/routes.js';
import chatRoutes from './chat/routes.js';
import setupChatSocket from './socket/chatSocket.js';
import conversationRoutes from './conversation/routes.js';
import availabilityRoutes from './availability/routes.js';
import appointmentsRoutes from './appointments/routes.js';
import http from 'http';
import cron from 'node-cron';
import { sendReminders } from './notifications/controller.js';
import publicKeyRoutes from './routes/publicKey.js';
import path from 'path';
import { initSocketIO } from './socket/socketInstance.js';
import quizRoutes from './quiz/route.js';
import setupWebRTC from './config/webrtcSocket.js';

const app = express();
const server = http.createServer(app);


const io = setupChatSocket(server);
initSocketIO(io);
setupWebRTC(io);

// ✅ CORRECT ici : on envoie le serveur HTTP

console.log('📡 Socket.io initialisé');

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/messages', chatRoutes(io)); // ✅ injecte io proprement
app.use('/api/conversations', conversationRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/public-key', publicKeyRoutes);
app.use('/uploads', express.static('uploads')); // accès public

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});

// 🔁 Exécution des rappels toutes les minutes
cron.schedule('* * * * *', async () => {
  console.log('⏰ Exécution du rappel toutes les minutes');
  await sendReminders();
});
