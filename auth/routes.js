import express from 'express';
import * as authController from './controller.js';
import authMiddleware from '../middleware/auth.js';
import checkPermission from '../middleware/permission.js';

const router = express.Router();

router.post('/register', authController.register);
router.post('/admin/create-user', authMiddleware('admin'), checkPermission('create_user'), authController.createUser);
router.post('/login', authController.login);
//router.put('/update-profile', authMiddleware(), checkPermission('update_own_profile'), authController.updateProfile);
router.post('/verify-otp', authController.verifyOTP);
router.post('/request-password-reset', authController.requestPasswordReset);
router.post('/reset-password', authController.resetPassword);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authController.logout);

router.put('/fcm-token', authMiddleware(), authController.saveFCMToken);

router.get('/psy', authMiddleware(), authController.getPsy);


router.put('/publicKey', authMiddleware(), authController.updatePublicKey); // Save my key
router.get('/publicKey/:userId', authMiddleware(), authController.getPublicKey);



export default router;