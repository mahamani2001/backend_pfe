
export default function setupWebRTC(io) {
    const rooms = {};

    io.on('connection', socket => {
        console.log('🔌 New socket connected:', socket.id);

        socket.on('join-room', ({ roomId, userId }) => {
            socket.join(roomId);
            rooms[roomId] = rooms[roomId] || [];
            rooms[roomId].push(socket.id);

            console.log(`👥 User ${userId} joined room ${roomId}`);
            socket.to(roomId).emit('user-joined', { userId, socketId: socket.id });
        });

        socket.on('webrtc-offer', (data) => {
            socket.to(data.roomId).emit('webrtc-offer', data);
        });

        socket.on('webrtc-answer', (data) => {
            socket.to(data.roomId).emit('webrtc-answer', data);
        });

        socket.on('webrtc-ice-candidate', (data) => {
            socket.to(data.roomId).emit('webrtc-ice-candidate', data);
        });

        socket.on('disconnect', () => {
            for (const roomId in rooms) {
                rooms[roomId] = rooms[roomId].filter(id => id !== socket.id);
                socket.to(roomId).emit('user-left', { socketId: socket.id });
            }
            console.log('❌ Socket disconnected:', socket.id);
        });
    });
}
