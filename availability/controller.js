import * as availabilityModel from '../availability/model.js';

export const createAvailability = async (req, res) => {
    const psychiatristId = req.user.userId;
    const { date, startTime, endTime } = req.body;
    try {
        const slot = await availabilityModel.createAvailability(psychiatristId, date, startTime, endTime);
        res.status(201).json(slot);
    } catch (err) {
        res.status(500).json({ message: 'Erreur création créneau', error: err.message });
    }
};

export const getAvailability = async (req, res) => {
    const { psyId } = req.params;
    try {
        const slots = await availabilityModel.getAvailabilityByPsychiatrist(psyId);
        res.status(200).json(slots);
    } catch (err) {
        res.status(500).json({ message: 'Erreur récupération créneaux', error: err.message });
    }
};

export const deleteAvailability = async (req, res) => {
    try {
        await availabilityModel.deleteAvailability(req.params.id);
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Erreur suppression créneau', error: err.message });
    }
};
