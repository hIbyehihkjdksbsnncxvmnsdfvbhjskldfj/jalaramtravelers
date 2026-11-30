const express = require('express');
const router = express.Router();
const driverController = require('../controllers/driverController');
const { requireAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Drivers management routes (Admin protected)
router.get('/', requireAdmin, driverController.getAllDrivers);
router.get('/available', requireAdmin, driverController.getAvailableDrivers);
router.post('/available', requireAdmin, driverController.getAvailableDrivers);
router.get('/:id', requireAdmin, driverController.getDriverById);
router.get('/:id/current-trip', requireAdmin, driverController.getDriverCurrentTrip);
router.post('/', requireAdmin, upload.single('driver_photo'), driverController.createDriver);
router.put('/:id', requireAdmin, upload.single('driver_photo'), driverController.updateDriver);
router.delete('/:id', requireAdmin, driverController.deleteDriver);
router.patch('/:id/availability', requireAdmin, driverController.toggleAvailability);
router.patch('/:id/status', requireAdmin, driverController.toggleStatus);

module.exports = router;
