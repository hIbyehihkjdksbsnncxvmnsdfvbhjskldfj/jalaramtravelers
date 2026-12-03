const { query } = require('../config/db');
const { getEffectiveDateTimeRange, getBookingDateTimeSql, toDateString } = require('../utils/dateUtils');

/**
 * Get all taxis (with filtering options for customer vs admin, plus optional date-time availability check)
 */
async function getAllTaxis(req, res, next) {
  try {
    const { available_only, status, search, grouped, category_id, start_date, start_time, end_date, end_time, return_time, booking_id, include_schedule } = req.query;
    let sql = `
      SELECT t.taxi_id,
             t.category_id,
             vc.category_name,
             t.taxi_name,
             t.vehicle_number,
             t.brand,
             t.model,
             t.seats,
             t.price_per_km,
             t.image,
             t.gallery,
             t.availability,
             t.status,
             t.created_at
      FROM taxis t
      LEFT JOIN vehicle_categories vc ON t.category_id = vc.category_id
      WHERE 1=1
    `;
    const params = [];

    // Filter by specific category if provided
    if (category_id) {
      sql += ' AND t.category_id = ?';
      params.push(category_id);
    }

    // Customer facing filter: only active & available taxis
    if (available_only === 'true') {
      sql += " AND t.status = 'Active' AND t.availability = 'Available'";
    } else {
      if (status) {
        sql += ' AND t.status = ?';
        params.push(status);
      }
    }

    if (search) {
      sql += ' AND (t.taxi_name LIKE ? OR t.brand LIKE ? OR t.model LIKE ? OR t.vehicle_number LIKE ? OR vc.category_name LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term, term);
    }

    sql += ' ORDER BY t.status ASC, t.availability ASC, t.taxi_id DESC';

    let taxis = await query(sql, params);

    // Optional date-time availability annotation when start_date or booking_id is provided
    let targetStart = start_date ? toDateString(start_date) : null;
    let targetStartTime = start_time || null;
    let targetEnd = end_date ? toDateString(end_date) : null;
    let targetEndTime = return_time || end_time || null;
    let excludeBookingId = booking_id ? parseInt(booking_id, 10) : null;

    if (booking_id && (!targetStart || !targetStartTime)) {
      const bRows = await query(
        `SELECT booking_id, trip_type, DATE_FORMAT(booking_date, '%Y-%m-%d') AS booking_date, booking_time, DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date, return_time FROM bookings WHERE booking_id = ? LIMIT 1`,
        [booking_id]
      );
      if (bRows && bRows.length > 0) {
        const b = bRows[0];
        if (!targetStart) targetStart = b.booking_date;
        if (!targetStartTime) targetStartTime = b.booking_time;
        if (!targetEnd && b.trip_type === 'Round Trip') targetEnd = b.end_date;
        if (!targetEndTime && b.trip_type === 'Round Trip') targetEndTime = b.return_time;
        excludeBookingId = b.booking_id;
      }
    }

    if (targetStart) {
      const { startDateTime: effStartDT, endDateTime: effEndDT } = getEffectiveDateTimeRange(
        targetStart,
        targetStartTime,
        targetEnd,
        targetEndTime
      );
      const { startExpr, endExpr } = getBookingDateTimeSql('b');
      const busyRows = await query(
        `SELECT b.taxi_id, b.booking_id, b.customer_name, b.trip_type,
                DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
                b.booking_time,
                DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
                b.return_time
         FROM bookings b
         WHERE b.status = 'Confirmed'
           AND (? IS NULL OR b.booking_id != ?)
           AND ${startExpr} < ?
           AND ${endExpr} > ?
         ORDER BY b.booking_date ASC, b.booking_time ASC`,
        [excludeBookingId, excludeBookingId, effEndDT, effStartDT]
      );
      const conflictMap = new Map();
      for (const r of busyRows) {
        if (!conflictMap.has(r.taxi_id)) conflictMap.set(r.taxi_id, []);
        conflictMap.get(r.taxi_id).push(r);
      }
      taxis = taxis.map((t) => {
        const conflicts = conflictMap.get(t.taxi_id) || [];
        return {
          ...t,
          is_available_for_dates: t.status === 'Active' && conflicts.length === 0,
          conflicting_bookings: conflicts
        };
      });
    }

    if (include_schedule === 'true') {
      const { endExpr } = getBookingDateTimeSql('b');
      const upcomingRows = await query(`
        SELECT b.taxi_id, b.booking_id, b.customer_name, b.trip_type,
               DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
               b.booking_time,
               DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
               b.return_time,
               b.pickup_location, b.drop_location,
               d.driver_name
        FROM bookings b
        LEFT JOIN drivers d ON b.driver_id = d.driver_id
        WHERE b.status = 'Confirmed'
          AND ${endExpr} >= NOW()
        ORDER BY b.booking_date ASC, b.booking_time ASC
      `);
      const schedMap = new Map();
      for (const r of upcomingRows) {
        if (!schedMap.has(r.taxi_id)) schedMap.set(r.taxi_id, []);
        schedMap.get(r.taxi_id).push(r);
      }
      taxis = taxis.map((t) => ({
        ...t,
        upcoming_bookings: schedMap.get(t.taxi_id) || []
      }));
    }

    // If grouped=true, display only one representative card per unique vehicle model (brand + model)
    if (grouped === 'true') {
      const modelMap = new Map();
      for (const t of taxis) {
        const key = `${(t.brand || '').trim().toLowerCase()}_${(t.model || '').trim().toLowerCase()}`;
        if (!modelMap.has(key)) {
          modelMap.set(key, { ...t, physical_count: 1 });
        } else {
          const current = modelMap.get(key);
          current.physical_count = (current.physical_count || 1) + 1;
          // Prefer a vehicle with an image or available status as representative
          if ((!current.image && t.image) || (current.availability !== 'Available' && t.availability === 'Available')) {
            modelMap.set(key, { ...t, physical_count: current.physical_count });
          }
        }
      }
      taxis = Array.from(modelMap.values());
    }

    return res.status(200).json({
      success: true,
      message: 'Taxis fetched successfully',
      data: { taxis }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get single taxi by ID
 */
async function getTaxiById(req, res, next) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM taxis WHERE taxi_id = ? LIMIT 1', [id]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Taxi not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: { taxi: rows[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create new taxi (Admin only)
 */
async function createTaxi(req, res, next) {
  try {
    let { category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, gallery, availability, status } = req.body;

    if (!vehicle_number) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle registration number is required'
      });
    }

    // If category_id is provided, resolve missing properties from category
    let matchedCategory = null;
    if (category_id) {
      const catRows = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [category_id]);
      if (catRows.length > 0) {
        matchedCategory = catRows[0];
        brand = brand || matchedCategory.brand;
        model = model || matchedCategory.model;
        seats = seats || matchedCategory.seats;
        price_per_km = price_per_km || matchedCategory.price_per_km;
        taxi_name = taxi_name || `${matchedCategory.category_name} (${vehicle_number.trim().toUpperCase()})`;
      }
    }

    if (!taxi_name || !vehicle_number || !brand || !model || !seats || !price_per_km) {
      return res.status(400).json({
        success: false,
        message: 'All fields (Taxi Name, Vehicle Number, Brand, Model, Seats, Price Per KM) are required'
      });
    }

    // Check unique vehicle number
    const existing = await query('SELECT taxi_id FROM taxis WHERE vehicle_number = ? LIMIT 1', [vehicle_number.trim()]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Vehicle number '${vehicle_number}' is already registered`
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
    } else if (matchedCategory && matchedCategory.image) {
      image = matchedCategory.image;
    }

    // If still no category_id, look up or create matching category
    let finalCategoryId = category_id || null;
    if (!finalCategoryId) {
      const [existingCat] = await query(
        'SELECT category_id FROM vehicle_categories WHERE LOWER(TRIM(brand)) = LOWER(TRIM(?)) AND LOWER(TRIM(model)) = LOWER(TRIM(?)) LIMIT 1',
        [brand, model]
      );
      if (existingCat) {
        finalCategoryId = existingCat.category_id;
      } else {
        const catInsert = await query(`
          INSERT INTO vehicle_categories (category_name, brand, model, seats, price_per_km, image, status)
          VALUES (?, ?, ?, ?, ?, ?, 'Active')
        `, [taxi_name.trim(), brand.trim(), model.trim(), parseInt(seats, 10), parseFloat(price_per_km), image]);
        finalCategoryId = catInsert.insertId;
      }
    }

    // Process additional gallery photos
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
    } else if (matchedCategory && matchedCategory.gallery) {
      try {
        const parsed = JSON.parse(matchedCategory.gallery);
        if (Array.isArray(parsed)) existingGallery = parsed;
      } catch (e) {}
    }

    const combinedGallery = [...existingGallery, ...newUploadedGallery];
    const galleryStr = combinedGallery.length > 0 ? JSON.stringify(combinedGallery) : null;

    const avail = availability === 'Unavailable' ? 'Unavailable' : 'Available';
    const stat = status === 'Inactive' ? 'Inactive' : 'Active';

    const insertSql = `
      INSERT INTO taxis (category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, image, gallery, availability, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await query(insertSql, [
      finalCategoryId,
      taxi_name.trim(),
      vehicle_number.trim().toUpperCase(),
      brand.trim(),
      model.trim(),
      parseInt(seats, 10),
      parseFloat(price_per_km),
      image,
      galleryStr,
      avail,
      stat
    ]);

    const newTaxi = await query('SELECT * FROM taxis WHERE taxi_id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Taxi added successfully',
      data: { taxi: newTaxi[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update existing taxi (Admin only)
 */
async function updateTaxi(req, res, next) {
  try {
    const { id } = req.params;
    const { category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, gallery, availability, status } = req.body;

    const existingRows = await query('SELECT * FROM taxis WHERE taxi_id = ? LIMIT 1', [id]);
    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Taxi not found'
      });
    }

    // Check unique vehicle number if changed
    if (vehicle_number) {
      const duplicate = await query('SELECT taxi_id FROM taxis WHERE vehicle_number = ? AND taxi_id != ? LIMIT 1', [
        vehicle_number.trim(),
        id
      ]);
      if (duplicate.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Vehicle number '${vehicle_number}' is already registered to another taxi`
        });
      }
    }

    let image = existingRows[0].image;
    if (req.files && req.files['image'] && req.files['image'][0]) {
      image = 'vehicles/' + req.files['image'][0].filename;
    } else if (req.file) {
      image = 'vehicles/' + req.file.filename;
    } else if (req.body.image !== undefined) {
      image = req.body.image && !req.body.image.startsWith('vehicles/') && !req.body.image.startsWith('http')
        ? 'vehicles/' + req.body.image
        : req.body.image;
    }

    let galleryStr = existingRows[0].gallery;
    if (
      req.body.gallery !== undefined ||
      req.body.existing_gallery !== undefined ||
      (req.files && req.files['gallery_images'])
    ) {
      let existingGallery = [];
      const rawGallery = req.body.gallery !== undefined ? req.body.gallery : req.body.existing_gallery;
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

      const newUploadedGallery = [];
      if (req.files && req.files['gallery_images'] && Array.isArray(req.files['gallery_images'])) {
        req.files['gallery_images'].forEach((file) => {
          newUploadedGallery.push('vehicles/' + file.filename);
        });
      }

      const combinedGallery = [...existingGallery, ...newUploadedGallery];
      galleryStr = combinedGallery.length > 0 ? JSON.stringify(combinedGallery) : null;
    }

    const finalCategoryId = category_id !== undefined ? (category_id ? parseInt(category_id, 10) : null) : existingRows[0].category_id;

    let finalBrand = brand ? brand.trim() : existingRows[0].brand;
    let finalModel = model ? model.trim() : existingRows[0].model;
    let finalSeats = seats ? parseInt(seats, 10) : existingRows[0].seats;
    let finalPrice = price_per_km ? parseFloat(price_per_km) : existingRows[0].price_per_km;

    // Inherit brand, model, capacity and per-km rate from vehicle category
    if (finalCategoryId) {
      const [catRows] = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [finalCategoryId]);
      if (catRows) {
        finalBrand = catRows.brand;
        finalModel = catRows.model;
        finalSeats = catRows.seats;
        finalPrice = catRows.price_per_km;
        if (!image) image = catRows.image;
      }
    }

    const updateSql = `
      UPDATE taxis
      SET category_id = ?,
          taxi_name = ?,
          vehicle_number = ?,
          brand = ?,
          model = ?,
          seats = ?,
          price_per_km = ?,
          image = ?,
          gallery = ?,
          availability = ?,
          status = ?
      WHERE taxi_id = ?
    `;

    await query(updateSql, [
      finalCategoryId,
      taxi_name ? taxi_name.trim() : existingRows[0].taxi_name,
      vehicle_number ? vehicle_number.trim().toUpperCase() : existingRows[0].vehicle_number,
      finalBrand,
      finalModel,
      finalSeats,
      finalPrice,
      image,
      galleryStr,
      availability || existingRows[0].availability,
      status || existingRows[0].status,
      id
    ]);

    const updated = await query('SELECT * FROM taxis WHERE taxi_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Taxi updated successfully',
      data: { taxi: updated[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete taxi (Admin only)
 */
async function deleteTaxi(req, res, next) {
  try {
    const { id } = req.params;

    // Check if taxi is linked to active or historical bookings
    const bookings = await query('SELECT booking_id FROM bookings WHERE taxi_id = ? LIMIT 1', [id]);
    if (bookings.length > 0) {
      // Soft-deactivate instead of breaking foreign key history
      await query("UPDATE taxis SET status = 'Inactive', availability = 'Unavailable' WHERE taxi_id = ?", [id]);
      return res.status(200).json({
        success: true,
        message: 'Taxi has booking history. It was marked Inactive to preserve records.'
      });
    }

    await query('DELETE FROM taxis WHERE taxi_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Taxi deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Toggle taxi availability (Admin only)
 */
async function toggleAvailability(req, res, next) {
  try {
    const { id } = req.params;
    const { availability } = req.body;

    const validAvail = availability === 'Unavailable' ? 'Unavailable' : 'Available';
    await query('UPDATE taxis SET availability = ? WHERE taxi_id = ?', [validAvail, id]);

    return res.status(200).json({
      success: true,
      message: `Taxi availability updated to ${validAvail}`,
      data: { availability: validAvail }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Toggle taxi status (Admin only)
 */
async function toggleStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatus = status === 'Inactive' ? 'Inactive' : 'Active';
    await query('UPDATE taxis SET status = ? WHERE taxi_id = ?', [validStatus, id]);

    return res.status(200).json({
      success: true,
      message: `Taxi status updated to ${validStatus}`,
      data: { status: validStatus }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllTaxis,
  getTaxiById,
  createTaxi,
  updateTaxi,
  deleteTaxi,
  toggleAvailability,
  toggleStatus
};
