/* const express = require("express");
const authMiddleware = require("../security/authMiddleware");
const { predictAnxiety, getHistory, getPatientsWithAnxiety } = require("../controllers/quizController");

const router = express.Router();


router.post("/predict", predictAnxiety);


router.get("/history/:patient_id", getHistory);


router.get("/psychiatre/patients", authMiddleware, getPatientsWithAnxiety);

module.exports = router;
 */