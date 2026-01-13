// 📁 tensorflowService.js (Node.js - TensorFlow.js direct)

import * as tf from '@tensorflow/tfjs';

import path from 'path';

let model;

export const loadModel = async () => {
    if (!model) {
        const modelPath = path.resolve('ml_model', 'model.json');
        model = await tf.loadLayersModel(`file://${modelPath}`);
        console.log('✅ Modèle ML chargé avec succès');
    }
};

export const predictAnxiety = async (answers) => {
    if (!model) await loadModel();

    const inputTensor = tf.tensor2d([answers]);
    const prediction = model.predict(inputTensor);
    const result = await prediction.array();

    const predictedClass = result[0].indexOf(Math.max(...result[0]));
    const confidence = Math.max(...result[0]);

    return {
        level: predictedClass,
        confidence: confidence.toFixed(2)
    };
};
