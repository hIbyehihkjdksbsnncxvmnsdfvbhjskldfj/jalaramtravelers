const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { requireAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Accept primary category photo ('image') and multiple gallery photos ('gallery_images')
const uploadCategoryPhotos = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'gallery_images', maxCount: 20 }
]);

// Public routes
router.get('/', categoryController.getAllCategories);
router.get('/:id', categoryController.getCategoryById);
router.get('/:id/cars', categoryController.getCategoryCars);

// Admin-protected routes
router.post('/', requireAdmin, uploadCategoryPhotos, categoryController.createCategory);
router.put('/:id', requireAdmin, uploadCategoryPhotos, categoryController.updateCategory);
router.patch('/:id/status', requireAdmin, categoryController.toggleCategoryStatus);
router.delete('/:id', requireAdmin, categoryController.deleteCategory);
router.post('/:id/cars', requireAdmin, uploadCategoryPhotos, categoryController.addCarToCategory);

module.exports = router;
