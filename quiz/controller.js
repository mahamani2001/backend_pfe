import { insertQuizResult, getResultsByUser } from './model.js';


// 🔸 Récupérer l’historique par utilisateur

// ✅ Contrôleur pour historique
export const getQuizHistoryByUser = async (req, res) => {
    const userId = req.params.userId;

    try {
        const results = await getResultsByUser(userId);
        res.status(200).json(results);
    } catch (error) {
        console.error('[Quiz history] ❌', error);
        res.status(500).json({ message: 'Erreur serveur lors de la récupération.' });
    }
};

export const saveResult = async (req, res) => {
    try {
        const { userId, score, anxietyLevel } = req.body;

        if (!userId || score == null || !anxietyLevel) {
            return res.status(400).json({ message: "Champs manquants." });
        }

        await insertQuizResult(userId, score, anxietyLevel);
        res.status(201).json({ message: "Résultat enregistré avec succès." });
    } catch (error) {
        console.error("[POST /quiz] ❌", error);
        res.status(500).json({ message: "Erreur lors de l’enregistrement." });
    }
};
