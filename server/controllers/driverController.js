const { query } = require('../config/db');
const { validatePhone } = require('../utils/validators');
const { getEffectiveDateTimeRange, getBookingDateTimeSql, toDateString } = require('../utils/dateUtils');

/**
 * Get all drivers
 * Supports date-time range query filters: start_date, start_time, end_date, end_time, booking_id, available_only
 * Dynamically computes driver availability based on active Confirmed bookings rather than static flags.
 */
async function getAllDrivers(req, res, next) {
  try {
    const { available_only, status, search, start_date, start_time, end_date, end_time, return_time, booking_id, include_schedule } = req.query;

    let targetStart = start_date ? toDateString(start_date) : null;
    let targetStartTime = start_time || null;
    let targetEnd = end_date ? toDateString(end_date) : null;
    let targetEndTime = return_time || end_time || null;
    let excludeBookingId = booking_id ? parseInt(booking_id, 10) : null;

    // If booking_id provided without explicit date-times, retrieve the booking's date-times
    if (booking_id && (!targetStart || !targetStartTime)) {
      const bookingRows = await query(`
        SELECT booking_id, trip_type,
               DATE_FORMAT(booking_date, '%Y-%m-%d') AS booking_date,
               booking_time,
               DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
               return_time
        FROM bookings WHERE booking_id = ? LIMIT 1
      `, [booking_id]);

      if (bookingRows && bookingRows.length > 0) {
        const bRow = bookingRows[0];
        if (!targetStart) targetStart = bRow.booking_date;
        if (!targetStartTime) targetStartTime = bRow.booking_time;
        if (!targetEnd && bRow.trip_type === 'Round Trip') targetEnd = bRow.end_date;
        if (!targetEndTime && bRow.trip_type === 'Round Trip') targetEndTime = bRow.return_time;
        excludeBookingId = bRow.booking_id;
      }
    }

    // Determine if date-time range availability check is active
    const isDateRangeCheck = Boolean(targetStart);
    let effStartDT = null;
    let effEndDT = null;

    if (isDateRangeCheck) {
      const range = getEffectiveDateTimeRange(targetStart, targetStartTime, targetEnd, targetEndTime);
      effStartDT = range.startDateTime;
      effEndDT = range.endDateTime;
    }

    const { startExpr, endExpr } = getBookingDateTimeSql('b');

    // 1. Find drivers with overlapping Confirmed bookings
    let busyDriverIds = new Set();
    let busyBookingMap = new Map();

    if (isDateRangeCheck) {
      const overlapSql = `
        SELECT DISTINCT b.driver_id, b.booking_id, b.customer_name,
               DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
               b.booking_time,
               DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
               b.return_time
        FROM bookings b
        WHERE b.driver_id IS NOT NULL
          AND b.status = 'Confirmed'
          AND (? IS NULL OR b.booking_id != ?)
          AND ${startExpr} < ?
          AND ${endExpr} > ?
      `;

      const busyRows = await query(overlapSql, [
        excludeBookingId,
        excludeBookingId,
        effEndDT,
        effStartDT
      ]);

      busyRows.forEach((r) => {
        busyDriverIds.add(r.driver_id);
        busyBookingMap.set(r.driver_id, r);
      });
    } else {
      // General roster view (check if currently on a Confirmed trip right now)
      const todayBusySql = `
        SELECT DISTINCT b.driver_id, b.booking_id, b.customer_name,
               DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
               b.booking_time,
               DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
               b.return_time
        FROM bookings b
        WHERE b.driver_id IS NOT NULL
          AND b.status = 'Confirmed'
          AND ${startExpr} <= NOW()
          AND ${endExpr} > NOW()
      `;

      const busyTodayRows = await query(todayBusySql);
      busyTodayRows.forEach((r) => {
        busyDriverIds.add(r.driver_id);
        busyBookingMap.set(r.driver_id, r);
      });
    }

    // 2. Build driver roster query
    let sql = 'SELECT driver_id, driver_name, phone, license_number, address, driver_photo, availability, status, created_at FROM drivers WHERE 1=1';
    const params = [];

    if (available_only === 'true') {
      sql += " AND status = 'Active'";
      if (busyDriverIds.size > 0) {
        const placeholders = Array.from(busyDriverIds).map(() => '?').join(',');
        sql += ` AND driver_id NOT IN (${placeholders})`;
        params.push(...Array.from(busyDriverIds));
      }
    } else {
      if (status && status !== 'All') {
        sql += ' AND status = ?';
        params.push(status);
      }
    }

    if (search) {
      sql += ' AND (driver_name LIKE ? OR phone LIKE ? OR license_number LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY status ASC, driver_name ASC, driver_id DESC';

    const rawDrivers = await query(sql, params);

    // 3. Dynamically compute availability status based on booking dates
    let upcomingMap = new Map();
    if (include_schedule === 'true') {
      const upcomingRows = await query(`
        SELECT b.driver_id, b.booking_id, b.customer_name, b.trip_type,
               DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
               b.booking_time,
               DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
               b.return_time,
               b.pickup_location, b.drop_location,
               t.vehicle_number
        FROM bookings b
        LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
        WHERE b.driver_id IS NOT NULL
          AND b.status = 'Confirmed'
          AND ${endExpr} >= NOW()
        ORDER BY b.booking_date ASC, b.booking_time ASC
      `);
      for (const r of upcomingRows) {
        if (!upcomingMap.has(r.driver_id)) upcomingMap.set(r.driver_id, []);
        upcomingMap.get(r.driver_id).push(r);
      }
    }

    const drivers = rawDrivers.map((d) => {
      const isBusy = busyDriverIds.has(d.driver_id);
      const isInactive = d.status === 'Inactive';
      const dynamicAvail = isInactive ? 'Inactive' : (isBusy ? 'Unavailable' : 'Available');

      return {
        ...d,
        availability: dynamicAvail,
        is_available: !isBusy && !isInactive,
        active_trip: busyBookingMap.get(d.driver_id) || null,
        ...(include_schedule === 'true' ? { upcoming_bookings: upcomingMap.get(d.driver_id) || [] } : {})
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Drivers fetched successfully',
      data: {
        filter_date_range: isDateRangeCheck ? { start_date: effStartDT, end_date: effEndDT } : null,
        drivers
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Dedicated endpoint: Get available drivers for requested trip dates
 * GET or POST /api/drivers/available
 */
async function getAvailableDrivers(req, res, next) {
  try {
    const startDateInput = req.query.start_date || req.body?.start_date;
    const endDateInput = req.query.end_date || req.body?.end_date;
    const bookingIdInput = req.query.booking_id || req.body?.booking_id;

    let startDate = startDateInput;
    let endDate = endDateInput;
    let excludeBookingId = bookingIdInput ? parseInt(bookingIdInput, 10) : null;

    if (bookingIdInput && (!startDate || !endDate)) {
      const bookingRows = await query(`
        SELECT booking_id,
               DATE_FORMAT(booking_date, '%Y-%m-%d') AS booking_date,
               DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date
        FROM bookings WHERE booking_id = ? LIMIT 1
      `, [bookingIdInput]);

      if (bookingRows && bookingRows.length > 0) {
        if (!startDate) startDate = bookingRows[0].booking_date;
        if (!endDate) endDate = bookingRows[0].end_date;
        excludeBookingId = bookingRows[0].booking_id;
      }
    }

    if (!startDate) {
      return res.status(400).json({
        success: false,
        message: 'Please provide start_date (or booking_id) to check available drivers.'
      });
    }

    const { startDate: effStart, endDate: effEnd } = getEffectiveDateRange(startDate, endDate);

    // Overlap condition: existing_start < requested_end AND existing_end > requested_start
    const overlapSql = `
      SELECT DISTINCT b.driver_id
      FROM bookings b
      WHERE b.driver_id IS NOT NULL
        AND b.status = 'Confirmed'
        AND (? IS NULL OR b.booking_id != ?)
        AND b.booking_date < ?
        AND (CASE WHEN b.end_date IS NOT NULL AND b.end_date > b.booking_date THEN b.end_date ELSE DATE_ADD(b.booking_date, INTERVAL 1 DAY) END) > ?
    `;

    const busyRows = await query(overlapSql, [
      excludeBookingId,
      excludeBookingId,
      effEnd,
      effStart
    ]);

    const busyDriverIds = busyRows.map((r) => r.driver_id);

    let driverSql = `
      SELECT driver_id, driver_name, phone, license_number, address, driver_photo, availability, status, created_at
      FROM drivers
      WHERE status = 'Active'
    `;
    const params = [];

    if (busyDriverIds.length > 0) {
      const placeholders = busyDriverIds.map(() => '?').join(',');
      driverSql += ` AND driver_id NOT IN (${placeholders})`;
      params.push(...busyDriverIds);
    }

    driverSql += ' ORDER BY driver_name ASC';

    const drivers = await query(driverSql, params);

    return res.status(200).json({
      success: true,
      message: `Found ${drivers.length} available driver(s) for ${effStart} to ${effEnd}`,
      data: {
        date_range: {
          start_date: effStart,
          end_date: effEnd
        },
        drivers: drivers.map((d) => ({
          ...d,
          availability: 'Available',
          is_available: true
        }))
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get single driver by ID
 */
async function getDriverById(req, res, next) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM drivers WHERE driver_id = ? LIMIT 1', [id]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Driver not found'
      });
    }

    // Check if on trip today
    const busyToday = await query(`
      SELECT b.booking_id,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(CASE WHEN b.end_date IS NOT NULL AND b.end_date > b.booking_date THEN b.end_date ELSE DATE_ADD(b.booking_date, INTERVAL 1 DAY) END, '%Y-%m-%d') AS end_date
      FROM bookings b
      WHERE b.driver_id = ? AND b.status = 'Confirmed'
        AND b.booking_date <= CURRENT_DATE()
        AND (CASE WHEN b.end_date IS NOT NULL AND b.end_date > b.booking_date THEN b.end_date ELSE DATE_ADD(b.booking_date, INTERVAL 1 DAY) END) > CURRENT_DATE()
      LIMIT 1
    `, [id]);

    const driver = rows[0];
    const isBusy = busyToday.length > 0;
    driver.availability = driver.status === 'Inactive' ? 'Inactive' : (isBusy ? 'Unavailable' : 'Available');
    driver.is_available = !isBusy && driver.status === 'Active';

    return res.status(200).json({
      success: true,
      data: { driver }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get current active trip for a driver (dynamically fetched from bookings)
 */
async function getDriverCurrentTrip(req, res, next) {
  try {
    const { id } = req.params;

    const driverRows = await query('SELECT * FROM drivers WHERE driver_id = ? LIMIT 1', [id]);
    if (!driverRows || driverRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Driver not found'
      });
    }

    const driver = driverRows[0];

    // Find active Confirmed booking for this driver
    const tripSql = `
      SELECT b.booking_id, b.customer_name, b.phone AS customer_phone,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(CASE WHEN b.end_date IS NOT NULL AND b.end_date > b.booking_date THEN b.end_date ELSE DATE_ADD(b.booking_date, INTERVAL 1 DAY) END, '%Y-%m-%d') AS end_date,
             b.booking_time,
             b.pickup_location, b.drop_location, b.trip_type, b.passengers, b.distance_km, b.total_amount,
             b.special_request, b.status AS booking_status,
             t.taxi_id, t.taxi_name, t.vehicle_number, t.brand, t.model, t.image AS taxi_image
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      WHERE b.driver_id = ? AND b.status = 'Confirmed'
      ORDER BY b.booking_date ASC, b.booking_time ASC
      LIMIT 1
    `;

    const tripRows = await query(tripSql, [id]);

    return res.status(200).json({
      success: true,
      data: {
        driver,
        currentTrip: tripRows.length > 0 ? tripRows[0] : null
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create new driver (Admin only)
 */
async function createDriver(req, res, next) {
  try {
    const { driver_name, phone, license_number, address, availability, status } = req.body;

    if (!driver_name || !phone || !license_number) {
      return res.status(400).json({
        success: false,
        message: 'Driver Name, Phone, and License Number are required'
      });
    }

    if (!validatePhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit Indian mobile number'
      });
    }

    // Check unique license number
    const existingLicense = await query('SELECT driver_id FROM drivers WHERE license_number = ? LIMIT 1', [license_number.trim()]);
    if (existingLicense.length > 0) {
      return res.status(400).json({
        success: false,
        message: `License number '${license_number}' is already registered`
      });
    }

    let photo = null;
    if (req.file) {
      photo = 'drivers/' + req.file.filename;
    } else if (req.body.driver_photo) {
      photo = req.body.driver_photo.startsWith('drivers/') || req.body.driver_photo.startsWith('http')
        ? req.body.driver_photo
        : 'drivers/' + req.body.driver_photo;
    }

    const avail = availability === 'Unavailable' ? 'Unavailable' : 'Available';
    const stat = status === 'Inactive' ? 'Inactive' : 'Active';

    const insertSql = `
      INSERT INTO drivers (driver_name, phone, license_number, address, driver_photo, availability, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await query(insertSql, [
      driver_name.trim(),
      phone.trim(),
      license_number.trim().toUpperCase(),
      address ? address.trim() : null,
      photo,
      avail,
      stat
    ]);

    const newDriver = await query('SELECT * FROM drivers WHERE driver_id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Driver registered successfully',
      data: { driver: newDriver[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update existing driver (Admin only)
 */
async function updateDriver(req, res, next) {
  try {
    const { id } = req.params;
    const { driver_name, phone, license_number, address, availability, status } = req.body;

    const existingRows = await query('SELECT * FROM drivers WHERE driver_id = ? LIMIT 1', [id]);
    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Driver not found'
      });
    }

    if (phone && !validatePhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit Indian mobile number'
      });
    }

    if (license_number) {
      const duplicate = await query('SELECT driver_id FROM drivers WHERE license_number = ? AND driver_id != ? LIMIT 1', [
        license_number.trim(),
        id
      ]);
      if (duplicate.length > 0) {
        return res.status(400).json({
          success: false,
          message: `License number '${license_number}' is already registered to another driver`
        });
      }
    }

    let photo = existingRows[0].driver_photo;
    if (req.file) {
      photo = 'drivers/' + req.file.filename;
    } else if (req.body.driver_photo) {
      photo = req.body.driver_photo.startsWith('drivers/') || req.body.driver_photo.startsWith('http')
        ? req.body.driver_photo
        : 'drivers/' + req.body.driver_photo;
    }

    const updateSql = `
      UPDATE drivers
      SET driver_name = ?,
          phone = ?,
          license_number = ?,
          address = ?,
          driver_photo = ?,
          availability = ?,
          status = ?
      WHERE driver_id = ?
    `;

    await query(updateSql, [
      driver_name ? driver_name.trim() : existingRows[0].driver_name,
      phone ? phone.trim() : existingRows[0].phone,
      license_number ? license_number.trim().toUpperCase() : existingRows[0].license_number,
      address !== undefined ? (address ? address.trim() : null) : existingRows[0].address,
      photo,
      availability || existingRows[0].availability,
      status || existingRows[0].status,
      id
    ]);

    const updated = await query('SELECT * FROM drivers WHERE driver_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Driver updated successfully',
      data: { driver: updated[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete driver (Admin only)
 */
async function deleteDriver(req, res, next) {
  try {
    const { id } = req.params;

    // Check if driver has linked bookings
    const bookings = await query('SELECT booking_id FROM bookings WHERE driver_id = ? LIMIT 1', [id]);
    if (bookings.length > 0) {
      // Soft-deactivate to protect foreign keys and historical references
      await query("UPDATE drivers SET status = 'Inactive', availability = 'Unavailable' WHERE driver_id = ?", [id]);
      return res.status(200).json({
        success: true,
        message: 'Driver has booking history. Account marked Inactive to preserve trip logs.'
      });
    }

    await query('DELETE FROM drivers WHERE driver_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Driver deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Toggle driver availability (Admin only)
 */
async function toggleAvailability(req, res, next) {
  try {
    const { id } = req.params;
    const { availability } = req.body;

    const validAvail = availability === 'Unavailable' ? 'Unavailable' : 'Available';
    await query('UPDATE drivers SET availability = ? WHERE driver_id = ?', [validAvail, id]);

    return res.status(200).json({
      success: true,
      message: `Driver availability changed to ${validAvail}`,
      data: { availability: validAvail }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Toggle driver status (Admin only)
 */
async function toggleStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatus = status === 'Inactive' ? 'Inactive' : 'Active';
    await query('UPDATE drivers SET status = ? WHERE driver_id = ?', [validStatus, id]);

    return res.status(200).json({
      success: true,
      message: `Driver status changed to ${validStatus}`,
      data: { status: validStatus }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllDrivers,
  getAvailableDrivers,
  getDriverById,
  getDriverCurrentTrip,
  createDriver,
  updateDriver,
  deleteDriver,
  toggleAvailability,
  toggleStatus
};
