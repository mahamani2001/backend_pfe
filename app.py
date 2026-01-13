from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import tensorflow as tf
from tensorflow.keras.preprocessing.sequence import pad_sequences
import pickle

# 📌 Initialiser Flask
app = Flask(__name__)
CORS(app)  # Autoriser les requêtes externes (Postman, Flutter, etc.)

# 📌 Charger le modèle entraîné
model = tf.keras.models.load_model("anxieteee.h5")

# 📌 Charger le tokenizer pour la question ouverte
with open("tokenizer.pkl", "rb") as handle:
    tokenizer = pickle.load(handle)

@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.json

        # 📌 Vérifier que les bonnes données sont envoyées
        if "closed_questions" not in data or "open_question" not in data:
            return jsonify({"error": "Données manquantes. Envoyez 'closed_questions' et 'open_question'."}), 400

        # 📌 Récupérer les données envoyées
        closed_questions = np.array(data["closed_questions"]).reshape(1, -1)  # 14 questions fermées
        open_question = [data["open_question"]]  # Texte de la question ouverte

        # 📌 Prétraitement du texte
        open_sequence = tokenizer.texts_to_sequences(open_question)
        open_sequence = pad_sequences(open_sequence, maxlen=50)

        # 📌 Fusionner les entrées
        input_data = np.hstack((closed_questions, open_sequence))

        # 📌 Vérifier la taille et ajuster
        if input_data.shape[1] < model.input_shape[1]:
            padding = np.zeros((input_data.shape[0], model.input_shape[1] - input_data.shape[1]))
            input_data = np.hstack((input_data, padding))
        elif input_data.shape[1] > model.input_shape[1]:
            input_data = input_data[:, :model.input_shape[1]]

        # 📌 Prédiction avec le modèle
        prediction = model.predict(input_data)

        # 📌 Extraction des résultats
        predicted_class = np.argmax(prediction[0])  # Niveau d'anxiété
        predicted_score = max(0, min(float(prediction[1][0][0]) * 100, 100))  # Score limité à [0, 100]

        # 📌 Réponse JSON
        response = {
            "anxiety_level": ["Low", "Moderate", "High", "Very High"][predicted_class],
            "anxiety_score": round(predicted_score, 2)
        }

        return jsonify(response)

    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
