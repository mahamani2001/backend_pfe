let ioInstance;

export const initSocketIO = (io) => {
    ioInstance = io;
};

export const getSocketIOInstance = () => {
    if (!ioInstance) {
        throw new Error('Socket.IO non initialisé');
    }
    return ioInstance;
};


export const uploadFileMessage = async (req, res) => {
  try {
    const { appointmentId, receiverId } = req.body;
    const senderId = req.user.userId;

    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier reçu' });
    }

    const mime = req.file.mimetype;
    let type = 'file';
    if (mime.startsWith('image/')) type = 'image';
    else if (mime === 'application/pdf') type = 'pdf';

    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    const saved = await saveMessage({
      appointmentId,
      senderId,
      receiverId,
      iv: '',
      ciphertext: fileUrl,
      tag: '',
      status: 'sent',
      type,
    });

    // ⚡ Émission en temps réel via Socket.IO
    const receiverSocket = getSocketByUserId(receiverId); // ⚠️ à gérer dans socket.js
    if (receiverSocket) {
      receiverSocket.emit('message', {
        type,
        fileUrl,
        fileName: req.file.originalname,
        from: senderId,
        appointmentId,
        createdAt: new Date().toISOString(),
      });
    }

    res.status(201).json({ url: fileUrl });
  } catch (error) {
    console.error('[POST uploadFileMessage] ❌', error);
    res.status(500).json({ message: 'Erreur lors de l’upload du fichier' });
  }
};