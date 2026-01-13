from flask import Flask, request, jsonify
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import load_model
from tensorflow.keras.losses import MeanSquaredError
from sklearn.preprocessing import StandardScaler
import joblib


app = Flask(__name__)


model = load_model("an.h5", custom_objects={'mse': MeanSquaredError()})
scaler = joblib.load("scal.pkl")


anxiety_labels = {0: "Minimal", 1: "Mild", 2: "Moderate", 3: "Severe"}

@app.route('/predict', methods=['POST'])
def predict():
    try:
       
        data = request.get_json()
        if not all(q in data for q in ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"]):
            return jsonify({"error": "Toutes les réponses Q1 à Q7 doivent être fournies."}), 400

        
        user_input = np.array([
            data["Q1"], data["Q2"], data["Q3"], data["Q4"],
            data["Q5"], data["Q6"], data["Q7"]
        ]).reshape(1, -1)

        
        user_input_scaled = scaler.transform(user_input)

        
        predictions = model.predict(user_input_scaled)

        
        probabilities = predictions[0][0]
        predicted_class = probabilities.argmax()
        predicted_label = anxiety_labels[predicted_class]
        probability_percent = round(probabilities[predicted_class] * 100)

        
        predicted_score = round(predictions[1][0][0])

        
        max_score = 21
        predicted_score_percent = round((predicted_score / max_score) * 100)

        
        response = {
            "Niveau d'anxiété prédit": predicted_label,
            "Probabilité": f"{probability_percent}%",
            "Score d'anxiété": f"{predicted_score}/21",
            "Score en pourcentage": f"{predicted_score_percent}%"
            
        } #Extraction des résultats (niveau, score , qlq détails )
        print(" Niveau d'anxiété prédit par le modèle :", predicted_label)
        print(" score d'anxiété prédit par le modèle :", predicted_score_percent)

        return jsonify(response)
     
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
