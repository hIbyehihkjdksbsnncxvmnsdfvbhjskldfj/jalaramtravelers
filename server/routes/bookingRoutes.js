const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { requireAdmin } = require('../middleware/authMiddleware');

// Customer booking creation (No auth)
router.post('/', bookingController.createBooking);

// Admin-protected booking management routes
router.get('/', requireAdmin, bookingController.getAllBookings);
router.get('/:id', requireAdmin, bookingController.getBookingById);
router.patch('/:id/confirm', requireAdmin, bookingController.confirmBooking);
router.put('/:id/confirm', requireAdmin, bookingController.confirmBooking);
router.patch('/:id/taxi', requireAdmin, bookingController.reassignTaxi);
router.put('/:id/taxi', requireAdmin, bookingController.reassignTaxi);
router.patch('/:id/reassign-taxi', requireAdmin, bookingController.reassignTaxi);
router.put('/:id/reassign-taxi', requireAdmin, bookingController.reassignTaxi);
router.patch('/:id/reject', requireAdmin, bookingController.rejectBooking);
router.put('/:id/reject', requireAdmin, bookingController.rejectBooking);
router.patch('/:id/complete', requireAdmin, bookingController.completeBooking);
router.put('/:id/complete', requireAdmin, bookingController.completeBooking);
router.patch('/:id/cancel', requireAdmin, bookingController.cancelBooking);
router.put('/:id/cancel', requireAdmin, bookingController.cancelBooking);

module.exports = router;
