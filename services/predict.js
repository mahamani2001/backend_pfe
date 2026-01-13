import * as tf from '@tensorflow/tfjs';

import path from 'path';

const modelPath = path.resolve('../model_prediction/model.json');
const model = await tf.loadGraphModel(`file://${modelPath}`);

// Exemple de prédiction
const inputData = tf.tensor2d([[2, 1, 0, 3, 1, 2, 1]]); // 7 réponses entre 0 et 3
const prediction = model.predict(inputData);
prediction.print();
