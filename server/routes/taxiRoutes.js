const express = require('express');
const router = express.Router();
const taxiController = require('../controllers/taxiController');
const { requireAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Accept primary vehicle photo ('image') and multiple additional photos ('gallery_images')
const uploadTaxiPhotos = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'gallery_images', maxCount: 20 }
]);

// Public route to browse active & available taxis
router.get('/', taxiController.getAllTaxis);
router.get('/:id', taxiController.getTaxiById);

// Admin-protected routes
router.post('/', requireAdmin, uploadTaxiPhotos, taxiController.createTaxi);
router.put('/:id', requireAdmin, uploadTaxiPhotos, taxiController.updateTaxi);
router.delete('/:id', requireAdmin, taxiController.deleteTaxi);
router.patch('/:id/availability', requireAdmin, taxiController.toggleAvailability);
router.patch('/:id/status', requireAdmin, taxiController.toggleStatus);

module.exports = router;
