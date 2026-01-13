import * as conversationModel from './model.js';

// ✅ Contrôleur pour récupérer mes contacts de conversation
export const getContacts = async (req, res) => {
    const userId = req.user.userId;
    const userRole = req.user.role;

    try {
        const targetRole = userRole === 'patient' ? 'psychiatrist' : 'patient';
        const contacts = await conversationModel.getConversationContacts(userId, targetRole);
        return res.status(200).json({ contacts });
    } catch (error) {
        return res.status(500).json({ message: 'Erreur serveur', error: error.message });
    }
};
