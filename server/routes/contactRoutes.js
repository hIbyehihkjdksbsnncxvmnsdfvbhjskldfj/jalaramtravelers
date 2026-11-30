const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { requireAdmin } = require('../middleware/authMiddleware');

// Customer contact submission (No auth)
router.post('/', contactController.submitContactMessage);

// Admin-protected contact message management
router.get('/', requireAdmin, contactController.getAllContactMessages);
router.patch('/:id/read', requireAdmin, contactController.markAsRead);
router.patch('/:id/replied', requireAdmin, contactController.markAsReplied);
router.delete('/:id', requireAdmin, contactController.deleteContactMessage);

module.exports = router;
