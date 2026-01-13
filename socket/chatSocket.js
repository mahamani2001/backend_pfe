import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { getUserById } from '../auth/model.js';
import { saveMessage } from '../chat/model.js';
import pool from '../config/db.js'; // 🔥 Ajoute bien l'import de ta DB ici
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);


const connectedUsers = new Map();

// Initialisation du serveur socket
const setupChatSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Middleware d'authentification
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      console.log("📥 Token reçu côté socket :", token);

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await getUserById(decoded.userId);

      if (!user) {
        console.log("❌ Utilisateur non trouvé avec ce token !");
        throw new Error('Utilisateur non trouvé');
      }

      socket.user = user;
      next();
    } catch (err) {
      console.error("🚫 Authentification Socket échouée :", err.message);
      next(new Error('Authentification échouée'));
    }
  });

  io.on('connection', (socket) => {
    console.log('🟢 Socket connecté:', socket.id);
    const userId = socket.user.id;
    const fullName = socket.user.full_name;
    socket.join(userId.toString());


    connectedUsers.set(userId, socket.id);
    console.log(`✅ Connexion : ${fullName} (ID ${userId}) avec socket ${socket.id}`);
    console.log('📶 Utilisateurs connectés :', Array.from(connectedUsers.entries()));
    socket.broadcast.emit('user_online', { userId });
    socket.on('online', ({ userId: emittedId }) => {
      if (emittedId !== userId) {
        console.warn(`⚠️ [SECURITY] ID falsifié : ${emittedId} ≠ ${userId}`);
        return;
      }
      connectedUsers.set(emittedId, socket.id);
      console.log(`📡 [ONLINE] ${fullName} (ID ${emittedId}) est maintenant en ligne`);

      // 🎯 Diffuse aux autres utilisateurs que je suis en ligne !
      socket.broadcast.emit('user_online', { userId: emittedId });
    });


    // ✅ Gestion du démarrage de consultation
    socket.on('join_consultation', async ({ appointmentId, mode }) => {
      console.log(`👥 ${fullName} rejoint la consultation ${appointmentId} en mode ${mode}`);

      try {
        const { rows } = await pool.query(
          'SELECT psychiatrist_id FROM appointments WHERE id = $1',
          [appointmentId]
        );

        if (rows.length === 0) {
          console.log(`❌ Aucun rendez-vous trouvé pour ID ${appointmentId}`);
          return;
        }

        const psychiatristId = rows[0].psychiatrist_id;
        const psychiatristSocketId = connectedUsers.get(psychiatristId);

        if (psychiatristSocketId) {
          if (socket.user.id !== psychiatristId) {
            io.to(psychiatristSocketId).emit('consultation_started', {
              appointmentId,
              from: socket.user.id,
              fullName: socket.user.full_name,
              mode,
            });
            console.log(`🔔 Notification envoyée au psychiatre ID ${psychiatristId} pour consultation ${appointmentId}`);
          } else {
            console.log(`ℹ️ Pas besoin d'envoyer notification à soi-même (psychiatre connecté)`);
          }
        } else {
          console.log(`⚠️ Psychiatre ID ${psychiatristId} pas en ligne pour consultation ${appointmentId}`);
        }
      } catch (error) {
        console.error(`❌ Erreur lors de la récupération du psychiatre :`, error.message);
      }
    });

    // 🔵 Envoi de messages
    socket.on('send_message', ({ to, cipherText, nonce, tag, appointmentId, fileUrl, type }) => {
      const receiverSocketId = connectedUsers.get(to);
      const payload = {
        from: socket.user.id,
        appointmentId,
        createdAt: new Date().toISOString(),
        status: 'sent',
      };

      if (fileUrl) {
        payload.fileUrl = fileUrl;
        payload.type = type;
      } else {
        payload.cipherText = cipherText;
        payload.nonce = nonce;
        payload.tag = tag;
      }

      if (receiverSocketId) {
        io.to(receiverSocketId).emit('receive_message', payload);
      }


    });




    // 🔵 Notifications de typing
    socket.on('typing', ({ to }) => {
      const receiverSocketId = connectedUsers.get(to);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('typing', { userId });
      }
    });

    socket.on('stop_typing', ({ to }) => {
      const receiverSocketId = connectedUsers.get(to);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('stop_typing', { userId });
      }
    });

    // 🔵 Marquer un message comme lu
    socket.on('message_read', ({ to, appointmentId, messageId }) => {
      const receiverSocketId = connectedUsers.get(to);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('message_read', {
          from: userId,
          appointmentId,
          messageId,
        });
        console.log(`📬 Lecture confirmée : ${userId} → ${to}`);
      }
    });
    socket.on('send_voice', async (data) => {
      try {
        const senderId = socket.user.id;
        ; // dépend de ton middleware d'auth
        const { to, appointmentId, fileName, duration, audio } = data;

        if (!audio || !Buffer.isBuffer(Buffer.from(audio))) {
          console.error('❌ Audio manquant ou invalide');
          return;
        }

        // Sauvegarder le fichier sur le serveur
        const buffer = Buffer.from(audio);
        const uploadDir = path.join(__dirname, '..', 'uploads');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

        const filename = `${Date.now()}_${fileName}`;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, buffer);

        const fileUrl = `${process.env.SERVER_URL || 'http://192.168.1.2:3001'}/uploads/${filename}`;

        // Enregistre dans la base de données
        const saved = await saveMessage({
          appointmentId,
          senderId,
          receiverId: to,
          iv: '',
          ciphertext: fileUrl,
          tag: '',
          status: 'sent',
          type: 'audio',
          fileName,
          duration,
        });

        // Envoie au destinataire
        const receiverSocketId = connectedUsers.get(to);
        const receiverSocket = io.sockets.sockets.get(receiverSocketId);

        if (receiverSocket) {
          receiverSocket.emit('receive_message', {
            from: senderId,
            appointmentId,
            type: 'audio',
            fileName,
            fileUrl,
            duration,
            createdAt: saved.created_at,
          });
        }

        console.log(`✅ Vocal sauvegardé et envoyé à ${to}`);
      } catch (err) {
        console.error('[Socket.send_voice] ❌', err);
      }
    });


    // 🔵 WebRTC - Appels audio/vidéo
    socket.on('call:join', ({ appointmentId }) => {
      socket.join(`call-${appointmentId}`);
      console.log(`📲 ${fullName} rejoint call-${appointmentId}`);
    });

    socket.on('call:offer', ({ appointmentId, offer }) => {
      socket.to(`call-${appointmentId}`).emit('call:offer', { offer, from: userId });
    });

    socket.on('call:answer', ({ appointmentId, answer }) => {
      socket.to(`call-${appointmentId}`).emit('call:answer', { answer, from: userId });
    });

    socket.on('call:candidate', ({ appointmentId, candidate }) => {
      socket.to(`call-${appointmentId}`).emit('call:candidate', { candidate, from: userId });
    });

    socket.on('call:end', ({ appointmentId }) => {
      socket.to(`call-${appointmentId}`).emit('call:end', { from: userId });
    });

    // 🔴 Déconnexion
    socket.on('disconnect', () => {
      connectedUsers.delete(userId);
      io.emit('user_offline', { userId });
      console.log(`❌ ${fullName} déconnecté`);
    });
  });

  return io;
};

export const uploadFileMessage = async (req, res) => {
  try {
    const { appointmentId, receiverId } = req.body;
    const senderId = req.user.userId;

    const mime = req.file.mimetype;
    let type = 'file';
    if (mime.startsWith('image/')) type = 'image';
    else if (mime === 'application/pdf') type = 'pdf';

    const fileUrl = `${process.env.SERVER_URL}/uploads/${req.file.filename}`;

    const saved = await saveMessage({
      appointmentId,
      senderId,
      receiverId,
      iv: '',
      ciphertext: fileUrl,
      tag: '',
      status: 'sent',
      type,
      fileName: req.file.originalname,
    });

    // ⚡ Notifier via socket
    const receiverSocketId = connectedUsers.get(parseInt(receiverId));
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('receive_message', {
        type,
        fileUrl,
        fileName: req.file.originalname,
        from: senderId,
        appointmentId,
        createdAt: new Date().toISOString(),
      });
    }

    res.status(201).json({ url: fileUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Upload failed' });
  }
};


export default setupChatSocket;
