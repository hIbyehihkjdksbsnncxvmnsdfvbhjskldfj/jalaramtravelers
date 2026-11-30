const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAdmin } = require('../middleware/authMiddleware');

// Public Auth
router.post('/login', authController.login);
router.post('/logout', authController.logout);

// Admin Profile & Self Credentials
router.get('/me', requireAdmin, authController.getMe);
router.put('/credentials', requireAdmin, authController.updateCredentials);
router.patch('/credentials', requireAdmin, authController.updateCredentials);
router.post('/credentials', requireAdmin, authController.updateCredentials);
router.put('/change-password', requireAdmin, authController.updateCredentials);
router.post('/change-password', requireAdmin, authController.updateCredentials);
router.put('/profile', requireAdmin, authController.updateCredentials);
router.patch('/profile', requireAdmin, authController.updateCredentials);

// Admin Users Management (List, Add, Delete)
router.get('/users', requireAdmin, authController.getAllAdminUsers);
router.post('/users', requireAdmin, authController.createAdminUser);
router.delete('/users/:id', requireAdmin, authController.deleteAdminUser);

module.exports = router;
