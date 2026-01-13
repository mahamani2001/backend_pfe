import { getMessagesByAppointment, saveMessage } from './model.js';
import pool from '../config/db.js';
import path from 'path';

export const fetchMessages = async (req, res) => {
    try {
        const { appointmentId } = req.params;
        const messages = await getMessagesByAppointment(appointmentId);
        return res.status(200).json({ messages });
    } catch (error) {
        console.error('[GET messages] ❌', error);
        return res.status(500).json({ message: 'Erreur lors de la récupération des messages' });
    }
};

// ✅ Message texte chiffré
export const storeMessage = async (req, res) => {
    try {
        const { appointmentId, iv, ciphertext, tag, to } = req.body;
        const senderId = req.user.userId;
        const receiverId = to;

        const saved = await saveMessage({
            appointmentId,
            senderId,
            receiverId,
            iv,
            ciphertext,
            tag,
            status: 'sent',
            type: 'text',
        });

        console.log(`💾 Message enregistré : texte de ${senderId} à ${receiverId}`);
        return res.status(201).json({ message: saved });
    } catch (error) {
        console.error('[POST message] ❌', error);
        return res.status(500).json({ message: "Erreur lors de l'enregistrement du message" });
    }
};

// ✅ Message vocal
export const uploadVoiceMessage = async (req, res) => {
    try {
        const { appointmentId, receiverId, duration } = req.body;
        const senderId = req.user.userId;

        if (!req.file) {
            return res.status(400).json({ message: 'Fichier audio manquant' });
        }

        const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

        const saved = await saveMessage({
            appointmentId,
            senderId,
            receiverId,
            iv: '',
            ciphertext: fileUrl,
            tag: '',
            status: 'sent',
            type: 'audio',
            fileName: req.file.originalname,
            duration: duration || null,
        });

        const receiverSocket = getSocketByUserId(receiverId);
        if (receiverSocket) {
            receiverSocket.emit('receive_message', {
                from: senderId,
                appointmentId,
                type: 'audio',
                fileUrl,
                fileName: req.file.originalname,
                createdAt: new Date().toISOString(),
            });
        }

        res.status(201).json({ message: 'Vocal envoyé', fileUrl });
    } catch (err) {
        console.error('[uploadVoiceMessage] ❌', err.message);
        res.status(500).json({ message: 'Erreur lors de l’envoi du vocal' });
    }
};


// ✅ Fichier/image/pdf
export const uploadFileMessage = async (req, res, io) => {
    const senderId = req.user.userId;

    console.log('🔐 Utilisateur authentifié :', req.user);

    if (!senderId) {
        console.error('❌ senderId est undefined');
        return res.status(401).json({ error: 'Utilisateur non authentifié' });
    }

    const { appointmentId, receiverId } = req.body;
    const file = req.file;
    const cleanFileName = file.originalname.normalize('NFKD').replace(/[^\x00-\x7F]/g, '');

    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${file.filename}`;

    const ext = path.extname(file.originalname).toLowerCase();
    let type = 'file';

    if (file.mimetype.startsWith('image') || ['.jpg', '.jpeg', '.png'].includes(ext)) {
        type = 'image';
    } else if (file.mimetype === 'application/pdf' || ext === '.pdf') {
        type = 'pdf';
    }

    try {
        await saveMessage({
            appointmentId,
            senderId,
            receiverId,
            ciphertext: fileUrl, // utilisé comme file URL ici
            type,
            fileName: cleanFileName || 'document.pdf',

        });

        // envoyer à l’autre utilisateur via socket
        // envoyer à l’autre utilisateur via socket
        io.to(String(receiverId)).emit('receive_message', {
            type,                         // 'image' ou 'pdf'
            fileUrl,                      // lien complet vers le fichier
            fileName: file.originalname,  // nom original
            appointmentId,
            createdAt: new Date().toISOString(),
            from: senderId                // très important pour le frontend Flutter
        });

        res.status(201).json({ url: fileUrl });
    } catch (err) {
        console.error('❌ Erreur upload fichier :', err);
        res.status(500).json({ error: 'Erreur interne serveur' });
    }
};

export const markAsRead = async (req, res) => {
    try {
        const { appointmentId } = req.params;
        const userId = req.user.userId;

        await pool.query(
            `UPDATE messages SET status = 'read' 
         WHERE appointment_id = $1 AND receiver_id = $2`,
            [appointmentId, userId]
        );

        return res.status(200).json({ message: 'Messages marqués comme lus' });
    } catch (error) {
        console.error('[PUT read] ❌', error);
        return res.status(500).json({ message: 'Erreur mise à jour lu' });
    }
};