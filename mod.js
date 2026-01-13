const express = require('express');
import * as tf from '@tensorflow/tfjs';


const bodyParser = require('body-parser');
const app = express();

// Charger le modèle TensorFlow.js
let model;
async function loadModel() {
    try {
        model = await tf.loadGraphModel('file://./model/model.json'); // Charger le modèle TensorFlow.js
        console.log("Modèle chargé avec succès !");
    } catch (error) {
        console.error("Erreur lors du chargement du modèle :", error);
    }
}

// Charger le scaler (si tu en as un sauvegardé comme dans ton code Flask, en utilisant 'joblib')
const fs = require('fs');
let scaler;
try {
    const scalerData = fs.readFileSync('scal.pkl');
    scaler = JSON.parse(scalerData); // Ici, tu devras probablement adapter le format du scaler
} catch (error) {
    console.error('Erreur lors du chargement du scaler:', error);
}

app.use(bodyParser.json());  // Parser pour traiter les requêtes JSON

const anxietyLabels = {
    0: "Minimal",
    1: "Mild",
    2: "Moderate",
    3: "Severe"
};

app.post('/predict', async (req, res) => {
    try {
        const data = req.body;

        // Vérifier si toutes les réponses sont fournies
        if (!data || !Object.keys(data).every(q => ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"].includes(q))) {
            return res.status(400).json({ "error": "Toutes les réponses Q1 à Q7 doivent être fournies." });
        }

        // Préparer l'entrée pour la prédiction (normalisation à faire selon ton scaler)
        const userInput = [
            data.Q1, data.Q2, data.Q3, data.Q4,
            data.Q5, data.Q6, data.Q7
        ];

        // Scaler les données d'entrée (tu devras peut-être adapter cette partie selon comment ton scaler est sauvegardé)
        const userInputScaled = userInput.map(x => (x - scaler.mean) / scaler.std); // Exemple simple, adapte à ton scaler

        const inputTensor = tf.tensor2d([userInputScaled]);

        // Effectuer la prédiction
        const predictions = model.predict(inputTensor);
        const probabilities = predictions.arraySync()[0];

        // Obtenir la classe prédite et la probabilité
        const predictedClass = probabilities.indexOf(Math.max(...probabilities));
        const predictedLabel = anxietyLabels[predictedClass];
        const probabilityPercent = Math.round(probabilities[predictedClass] * 100);

        // Score d'anxiété (supposé à partir de tes prédictions)
        const predictedScore = Math.round(predictions.arraySync()[1][0][0]);

        // Max score pour la normalisation
        const maxScore = 21;
        const predictedScorePercent = Math.round((predictedScore / maxScore) * 100);

        // Réponse
        const response = {
            "Niveau d'anxiété prédit": predictedLabel,
            "Probabilité": `${probabilityPercent}%`,
            "Score d'anxiété": `${predictedScore}/21`,
            "Score en pourcentage": `${predictedScorePercent}%`
        };

        console.log("Niveau d'anxiété prédit par le modèle:", predictedLabel);
        console.log("Score d'anxiété prédit par le modèle:", predictedScorePercent);

        return res.json(response);
    } catch (error) {
        console.error("Erreur lors de la prédiction:", error);
        return res.status(500).json({ "error": error.message });
    }
});

// Charger le modèle au démarrage
loadModel();

// Démarrer le serveur
app.listen(3000, () => {
    console.log('Serveur démarré sur http://localhost:3000');
});
