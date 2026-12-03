const { query } = require('../config/db');
const { getEffectiveDateTimeRange, getBookingDateTimeSql } = require('../utils/dateUtils');

/**
 * Get all vehicle categories with optional date-time availability checking and physical car counts
 */
async function getAllCategories(req, res, next) {
  try {
    const { available_only, status, search, date, start_date, end_date, start_time, end_time, return_time, include_cars } = req.query;

    let sql = `
      SELECT vc.category_id,
             vc.category_name,
             vc.brand,
             vc.model,
             vc.variant,
             vc.seats,
             vc.price_per_km,
             vc.image,
             vc.gallery,
             vc.description,
             vc.status,
             vc.created_at,
             COUNT(t.taxi_id) AS total_cars,
             SUM(CASE WHEN t.status = 'Active' THEN 1 ELSE 0 END) AS active_cars,
             SUM(CASE WHEN t.status = 'Active' AND t.availability = 'Available' THEN 1 ELSE 0 END) AS currently_available_cars
      FROM vehicle_categories vc
      LEFT JOIN taxis t ON vc.category_id = t.category_id
      WHERE 1=1
    `;
    const params = [];

    if (available_only === 'true') {
      sql += " AND vc.status = 'Active'";
    } else if (status && status !== 'All') {
      sql += ' AND vc.status = ?';
      params.push(status);
    }

    if (search && search.trim()) {
      sql += ' AND (vc.category_name LIKE ? OR vc.brand LIKE ? OR vc.model LIKE ? OR vc.variant LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    sql += ' GROUP BY vc.category_id ORDER BY vc.status ASC, vc.category_id ASC';

    const categories = await query(sql, params);

    // Resolve travel date-times if provided
    const effectiveStart = start_date || date;
    const effectiveEndTime = return_time || end_time;
    let reqStartDT = null;
    let reqEndDT = null;

    if (effectiveStart) {
      const resolved = getEffectiveDateTimeRange(effectiveStart, start_time, end_date, effectiveEndTime);
      reqStartDT = resolved.startDateTime;
      reqEndDT = resolved.endDateTime;
    }

    const { startExpr, endExpr } = getBookingDateTimeSql('b');

    // Process each category to compute availability on requested date/times
    const resultCategories = [];
    for (const cat of categories) {
      const catId = cat.category_id;
      const totalCars = Number(cat.total_cars) || 0;
      const activeCars = Number(cat.active_cars) || 0;
      const currentlyAvailableCars = Number(cat.currently_available_cars) || 0;

      let isAvailableForDates = true;
      let availableCarsCount = activeCars;

      if (reqStartDT && reqEndDT) {
        // Query active physical cars in this category that DO NOT have an overlapping Confirmed booking
        const availableCars = await query(`
          SELECT t.taxi_id, t.vehicle_number, t.taxi_name, t.availability, t.status
          FROM taxis t
          WHERE t.category_id = ?
            AND t.status = 'Active'
            AND t.taxi_id NOT IN (
              SELECT b.taxi_id
              FROM bookings b
              WHERE b.status = 'Confirmed'
                AND ${startExpr} < ?
                AND ${endExpr} > ?
            )
        `, [catId, reqEndDT, reqStartDT]);

        availableCarsCount = availableCars.length;
        isAvailableForDates = availableCarsCount > 0;
      } else {
        // When no specific travel dates are selected, check if at least one active car exists
        isAvailableForDates = activeCars > 0;
      }

      const categoryObj = {
        ...cat,
        total_cars: totalCars,
        active_cars: activeCars,
        currently_available_cars: currentlyAvailableCars,
        available_cars_count: availableCarsCount,
        is_available_for_dates: isAvailableForDates
      };

      // If requested, include physical cars list (useful for Admin view)
      if (include_cars === 'true' || req.query.admin === 'true') {
        const cars = await query(`
          SELECT taxi_id, category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km,
                 image, gallery, availability, status, created_at
          FROM taxis
          WHERE category_id = ?
          ORDER BY status ASC, availability ASC, taxi_id ASC
        `, [catId]);
        categoryObj.cars = cars;
      }

      resultCategories.push(categoryObj);
    }

    return res.status(200).json({
      success: true,
      message: 'Categories fetched successfully',
      data: { categories: resultCategories }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get single vehicle category by ID with its physical cars
 */
async function getCategoryById(req, res, next) {
  try {
    const { id } = req.params;
    const catRows = await query(`
      SELECT vc.*,
             COUNT(t.taxi_id) AS total_cars,
             SUM(CASE WHEN t.status = 'Active' THEN 1 ELSE 0 END) AS active_cars
      FROM vehicle_categories vc
      LEFT JOIN taxis t ON vc.category_id = t.category_id
      WHERE vc.category_id = ?
      GROUP BY vc.category_id
      LIMIT 1
    `, [id]);

    if (!catRows || catRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle category not found'
      });
    }

    const category = catRows[0];

    // Fetch physical cars under this category
    const cars = await query(`
      SELECT taxi_id, category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km,
             image, gallery, availability, status, created_at
      FROM taxis
      WHERE category_id = ?
      ORDER BY status ASC, availability ASC, taxi_id ASC
    `, [id]);

    category.cars = cars;

    return res.status(200).json({
      success: true,
      data: { category }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Automatically generates a clean category display name from Brand and Model
 * Example:
 * Brand: "Maruti Suzuki", Model: "Swift Dzire" -> "Maruti Suzuki Swift Dzire"
 * Brand: "BMW", Model: "BMW X7" -> "BMW X7" (avoids "BMW BMW X7")
 */
function generateCategoryName(brand, model) {
  const b = (brand || '').trim();
  const m = (model || '').trim();
  if (!b && !m) return '';
  if (!b) return m;
  if (!m) return b;
  if (m.toLowerCase().startsWith(b.toLowerCase())) {
    return m;
  }
  return `${b} ${m}`;
}

/**
 * Create a new vehicle category (Admin only)
 */
async function createCategory(req, res, next) {
  try {
    const {
      category_name,
      brand,
      model,
      variant,
      seats,
      price_per_km,
      description,
      status = 'Active'
    } = req.body;

    if (!brand || !brand.trim() || !model || !model.trim() || !seats || !price_per_km) {
      return res.status(400).json({
        success: false,
        message: 'Brand, Model, Seats, and Price Per KM are required'
      });
    }

    const cleanBrand = brand.trim();
    const cleanModel = model.trim();
    const cleanVariant = variant && variant.trim() ? variant.trim() : null;
    const resolvedCategoryName = category_name && category_name.trim()
      ? category_name.trim()
      : generateCategoryName(cleanBrand, cleanModel);

    // Prevent duplicate categories for the same brand, model, and variant combination
    let dupSql = `
      SELECT category_id, category_name FROM vehicle_categories
      WHERE LOWER(TRIM(brand)) = LOWER(TRIM(?))
        AND LOWER(TRIM(model)) = LOWER(TRIM(?))
    `;
    const dupParams = [cleanBrand, cleanModel];
    if (cleanVariant) {
      dupSql += ' AND LOWER(TRIM(variant)) = LOWER(TRIM(?))';
      dupParams.push(cleanVariant);
    } else {
      dupSql += ' AND (variant IS NULL OR TRIM(variant) = "")';
    }
    dupSql += ' LIMIT 1';

    const existingDup = await query(dupSql, dupParams);
    if (existingDup && existingDup.length > 0) {
      return res.status(400).json({
        success: false,
        message: `A vehicle category for '${cleanBrand} ${cleanModel}${cleanVariant ? ' (' + cleanVariant + ')' : ''}' already exists.`
      });
    }

    let image = null;
    if (req.files && req.files['image'] && req.files['image'][0]) {
      image = 'vehicles/' + req.files['image'][0].filename;
    } else if (req.file) {
      image = 'vehicles/' + req.file.filename;
    } else if (req.body.image) {
      image = req.body.image.startsWith('vehicles/') || req.body.image.startsWith('http')
        ? req.body.image
        : 'vehicles/' + req.body.image;
    }

    // Handle gallery photos
    const newUploadedGallery = [];
    if (req.files && req.files['gallery_images'] && Array.isArray(req.files['gallery_images'])) {
      req.files['gallery_images'].forEach((file) => {
        newUploadedGallery.push('vehicles/' + file.filename);
      });
    }

    let existingGallery = [];
    const rawGallery = req.body.gallery || req.body.existing_gallery;
    if (rawGallery) {
      try {
        const parsed = typeof rawGallery === 'string' ? JSON.parse(rawGallery) : rawGallery;
        if (Array.isArray(parsed)) {
          existingGallery = parsed
            .map((item) => (typeof item === 'string' ? item : item?.url || null))
            .filter(Boolean);
        }
      } catch (e) {
        if (typeof rawGallery === 'string' && rawGallery.trim()) {
          existingGallery = rawGallery.split(',').map((s) => s.trim()).filter(Boolean);
        }
      }
    }

    const combinedGallery = [...existingGallery, ...newUploadedGallery];
    const galleryJson = combinedGallery.length > 0 ? JSON.stringify(combinedGallery) : null;

    const insertRes = await query(`
      INSERT INTO vehicle_categories (
        category_name, brand, model, variant, seats, price_per_km,
        image, gallery, description, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      resolvedCategoryName,
      cleanBrand,
      cleanModel,
      cleanVariant,
      parseInt(seats, 10),
      parseFloat(price_per_km),
      image,
      galleryJson,
      description ? description.trim() : null,
      status || 'Active'
    ]);

    const newCategory = await query('SELECT * FROM vehicle_categories WHERE category_id = ?', [insertRes.insertId]);

    return res.status(201).json({
      success: true,
      message: `Category '${resolvedCategoryName}' created successfully`,
      data: { category: newCategory[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update vehicle category (Admin only)
 */
async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    const {
      category_name,
      brand,
      model,
      variant,
      seats,
      price_per_km,
      description,
      status
    } = req.body;

    const existingRows = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [id]);
    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    const existing = existingRows[0];

    const cleanBrand = brand !== undefined ? brand.trim() : existing.brand;
    const cleanModel = model !== undefined ? model.trim() : existing.model;
    const cleanVariant = variant !== undefined ? (variant ? variant.trim() : null) : existing.variant;
    const resolvedCategoryName = category_name && category_name.trim()
      ? category_name.trim()
      : generateCategoryName(cleanBrand, cleanModel);

    // Prevent duplicate categories for the same brand, model, and variant combination
    let dupSql = `
      SELECT category_id, category_name FROM vehicle_categories
      WHERE LOWER(TRIM(brand)) = LOWER(TRIM(?))
        AND LOWER(TRIM(model)) = LOWER(TRIM(?))
        AND category_id != ?
    `;
    const dupParams = [cleanBrand, cleanModel, id];
    if (cleanVariant) {
      dupSql += ' AND LOWER(TRIM(variant)) = LOWER(TRIM(?))';
      dupParams.push(cleanVariant);
    } else {
      dupSql += ' AND (variant IS NULL OR TRIM(variant) = "")';
    }
    dupSql += ' LIMIT 1';

    const existingDup = await query(dupSql, dupParams);
    if (existingDup && existingDup.length > 0) {
      return res.status(400).json({
        success: false,
        message: `A vehicle category for '${cleanBrand} ${cleanModel}${cleanVariant ? ' (' + cleanVariant + ')' : ''}' already exists.`
      });
    }

    let image = existing.image;
    if (req.files && req.files['image'] && req.files['image'][0]) {
      image = 'vehicles/' + req.files['image'][0].filename;
    } else if (req.file) {
      image = 'vehicles/' + req.file.filename;
    } else if (req.body.image !== undefined) {
      if (req.body.image === '' || req.body.image === null) {
        image = null;
      } else {
        image = req.body.image.startsWith('vehicles/') || req.body.image.startsWith('http')
          ? req.body.image
          : 'vehicles/' + req.body.image;
      }
    }

    // Process gallery
    const newUploadedGallery = [];
    if (req.files && req.files['gallery_images'] && Array.isArray(req.files['gallery_images'])) {
      req.files['gallery_images'].forEach((file) => {
        newUploadedGallery.push('vehicles/' + file.filename);
      });
    }

    let existingGallery = [];
    const rawGallery = req.body.gallery || req.body.existing_gallery;
    if (rawGallery) {
      try {
        const parsed = typeof rawGallery === 'string' ? JSON.parse(rawGallery) : rawGallery;
        if (Array.isArray(parsed)) {
          existingGallery = parsed
            .map((item) => (typeof item === 'string' ? item : item?.url || null))
            .filter(Boolean);
        }
      } catch (e) {
        if (typeof rawGallery === 'string' && rawGallery.trim()) {
          existingGallery = rawGallery.split(',').map((s) => s.trim()).filter(Boolean);
        }
      }
    } else if (req.body.gallery === '' || req.body.gallery === null) {
      existingGallery = [];
    } else if (existing.gallery) {
      try {
        const parsed = JSON.parse(existing.gallery);
        if (Array.isArray(parsed)) existingGallery = parsed;
      } catch (e) {
        existingGallery = [];
      }
    }

    const combinedGallery = [...existingGallery, ...newUploadedGallery];
    const galleryJson = combinedGallery.length > 0 ? JSON.stringify(combinedGallery) : null;

    await query(`
      UPDATE vehicle_categories
      SET category_name = ?,
          brand = ?,
          model = ?,
          variant = ?,
          seats = ?,
          price_per_km = ?,
          image = ?,
          gallery = ?,
          description = ?,
          status = ?
      WHERE category_id = ?
    `, [
      resolvedCategoryName,
      cleanBrand,
      cleanModel,
      cleanVariant,
      seats !== undefined ? parseInt(seats, 10) : existing.seats,
      price_per_km !== undefined ? parseFloat(price_per_km) : existing.price_per_km,
      image,
      galleryJson,
      description !== undefined ? (description ? description.trim() : null) : existing.description,
      status !== undefined ? status : existing.status,
      id
    ]);

    const updated = await query('SELECT * FROM vehicle_categories WHERE category_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      data: { category: updated[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Toggle category status (Active <-> Inactive)
 */
async function toggleCategoryStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const rows = await query('SELECT category_id, category_name, status FROM vehicle_categories WHERE category_id = ? LIMIT 1', [id]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    const cat = rows[0];
    const newStatus = status || (cat.status === 'Active' ? 'Inactive' : 'Active');

    await query('UPDATE vehicle_categories SET status = ? WHERE category_id = ?', [newStatus, id]);

    return res.status(200).json({
      success: true,
      message: `Category '${cat.category_name}' marked as ${newStatus}`,
      data: { category_id: id, status: newStatus }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a category (Admin only)
 */
async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;

    // Check if category has physical cars attached
    const [carsCount] = await query('SELECT COUNT(*) AS count FROM taxis WHERE category_id = ?', [id]);
    if (carsCount && carsCount.count > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete category because it contains ${carsCount.count} physical car(s). Please reassign or delete the physical cars first.`
      });
    }

    await query('DELETE FROM vehicle_categories WHERE category_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get physical cars for a specific category
 */
async function getCategoryCars(req, res, next) {
  try {
    const { id } = req.params;
    const cars = await query(`
      SELECT taxi_id, category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km,
             image, gallery, availability, status, created_at
      FROM taxis
      WHERE category_id = ?
      ORDER BY status ASC, availability ASC, taxi_id ASC
    `, [id]);

    return res.status(200).json({
      success: true,
      data: { cars }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Add a physical car directly under a category (Admin only)
 */
async function addCarToCategory(req, res, next) {
  try {
    const { id } = req.params;
    const targetCategoryId = req.body.category_id || id;
    const {
      vehicle_number,
      taxi_name,
      availability = 'Available',
      status = 'Active'
    } = req.body;

    if (!vehicle_number || !vehicle_number.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle registration number is required'
      });
    }

    // Verify category exists
    const [cat] = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [targetCategoryId]);
    if (!cat) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle category not found'
      });
    }

    // Verify registration number uniqueness
    const regNum = vehicle_number.trim().toUpperCase();
    const existing = await query('SELECT taxi_id FROM taxis WHERE LOWER(TRIM(vehicle_number)) = LOWER(TRIM(?)) LIMIT 1', [regNum]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Vehicle registration number '${regNum}' is already in use by another car.`
      });
    }

    // Handle optional physical vehicle photo upload, otherwise inherit category image
    let carImage = cat.image;
    if (req.files && req.files['image'] && req.files['image'][0]) {
      carImage = 'vehicles/' + req.files['image'][0].filename;
    } else if (req.file) {
      carImage = 'vehicles/' + req.file.filename;
    } else if (req.body.image) {
      carImage = req.body.image.startsWith('vehicles/') || req.body.image.startsWith('http')
        ? req.body.image
        : 'vehicles/' + req.body.image;
    }

    const resolvedName = taxi_name && taxi_name.trim()
      ? taxi_name.trim()
      : `${cat.category_name} (${regNum})`;

    const insertRes = await query(`
      INSERT INTO taxis (
        category_id, taxi_name, vehicle_number, brand, model,
        seats, price_per_km, image, gallery, availability, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      cat.category_id,
      resolvedName,
      regNum,
      cat.brand,
      cat.model,
      cat.seats,
      cat.price_per_km,
      carImage,
      cat.gallery,
      availability || 'Available',
      status || 'Active'
    ]);

    const newCar = await query('SELECT * FROM taxis WHERE taxi_id = ?', [insertRes.insertId]);

    return res.status(201).json({
      success: true,
      message: `Car '${regNum}' added to '${cat.category_name}' successfully`,
      data: { car: newCar[0] }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateCategoryName,
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  deleteCategory,
  getCategoryCars,
  addCarToCategory
};
