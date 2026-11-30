const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const { requireAdmin } = require('../middleware/authMiddleware');

// All private document endpoints are strictly protected by Admin authentication
router.use(requireAdmin);

router.get('/list', documentController.listDocuments);
router.get('/:category/:filename', documentController.getDocument);

module.exports = router;
