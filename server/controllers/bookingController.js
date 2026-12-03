const { query, getConnection } = require('../config/db');
const {
  validatePhone,
  validateBookingDate,
  validateFutureDateTime,
  validateReturnDateTime,
  validatePassengers,
  normalizePhone,
  formatTo24HourTime
} = require('../utils/validators');
const { generateBookingWhatsAppMessage, generateConfirmationWhatsAppMessage, generateRejectionWhatsAppMessage, getWhatsAppUrl } = require('../utils/whatsapp');
const { getEffectiveDateTimeRange, getBookingDateTimeSql, toDateString } = require('../utils/dateUtils');

/**
 * Customer: Create a new taxi booking
 */
async function createBooking(req, res, next) {
  try {
    const {
      category_id,
      taxi_id,
      customer_name,
      phone,
      booking_date,
      end_date,
      return_time,
      booking_time,
      pickup_location,
      drop_location,
      trip_type,
      passengers,
      distance_km,
      special_request
    } = req.body;

    // 1. Mandatory field checks (requires either category_id or taxi_id)
    if ((!category_id && !taxi_id) || !customer_name || !phone || !booking_date || !booking_time || !pickup_location || !drop_location || !trip_type || !passengers) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all required booking details.'
      });
    }

    if (!String(pickup_location).trim() || !String(drop_location).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Pickup and drop locations are required.'
      });
    }

    // 2. Validate phone number
    if (!validatePhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit Indian mobile number (e.g. 9876543210).'
      });
    }

    // 3. Validate booking date and pickup time (must be in the future)
    if (!validateBookingDate(booking_date)) {
      return res.status(400).json({
        success: false,
        message: 'Pickup date cannot be in the past.'
      });
    }

    if (!validateFutureDateTime(booking_date, booking_time)) {
      return res.status(400).json({
        success: false,
        message: 'Pickup date and time must be in the future.'
      });
    }

    // 4. Validate passengers
    if (!validatePassengers(passengers)) {
      return res.status(400).json({
        success: false,
        message: 'Passengers must be at least 1.'
      });
    }

    // 5. Validate trip type and return date/time for Round Trip
    const validTripType = trip_type === 'Round Trip' ? 'Round Trip' : 'One Way';
    if (validTripType === 'Round Trip' && (end_date || return_time)) {
      const targetReturnDate = end_date || booking_date;
      const targetReturnTime = return_time || '18:00:00';
      if (!validateReturnDateTime(booking_date, booking_time, targetReturnDate, targetReturnTime)) {
        return res.status(400).json({
          success: false,
          message: 'Return date and time must be after pickup date and time.'
        });
      }
    }
    const passengerCount = parseInt(passengers, 10);

    // 6. Resolve Category and Vehicle Constraints
    let resolvedCategoryId = category_id ? parseInt(category_id, 10) : null;
    let categoryObj = null;

    if (resolvedCategoryId) {
      const catRows = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [resolvedCategoryId]);
      if (!catRows || catRows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'The selected vehicle category does not exist.'
        });
      }
      categoryObj = catRows[0];
      if (categoryObj.status !== 'Active') {
        return res.status(400).json({
          success: false,
          message: `The vehicle category '${categoryObj.category_name}' is currently unavailable.`
        });
      }
    } else if (taxi_id) {
      const taxiRows = await query('SELECT * FROM taxis WHERE taxi_id = ? LIMIT 1', [taxi_id]);
      if (!taxiRows || taxiRows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'The selected vehicle does not exist.'
        });
      }
      const t = taxiRows[0];
      if (t.category_id) {
        resolvedCategoryId = t.category_id;
        const catRows = await query('SELECT * FROM vehicle_categories WHERE category_id = ? LIMIT 1', [resolvedCategoryId]);
        if (catRows && catRows.length > 0) categoryObj = catRows[0];
      }
      if (!categoryObj) {
        categoryObj = {
          category_id: null,
          category_name: t.taxi_name,
          brand: t.brand,
          model: t.model,
          seats: t.seats,
          price_per_km: t.price_per_km
        };
      }
    }

    const vehicleCapacity = parseInt(categoryObj.seats, 10);
    if (passengerCount > vehicleCapacity) {
      return res.status(400).json({
        success: false,
        message: `Passenger count (${passengerCount}) exceeds the vehicle seating capacity (${vehicleCapacity} seats) for ${categoryObj.category_name}. Please choose a larger vehicle or reduce passenger count.`
      });
    }

    // 7. Physical vehicle assignment & date-time overlap prevention across all physical cars in the category
    const effectiveEndDate = validTripType === 'Round Trip' ? end_date : null;
    const effectiveReturnTime = validTripType === 'Round Trip' ? return_time : null;
    const { startDateTime: reqStartDT, endDateTime: reqEndDT } = getEffectiveDateTimeRange(
      booking_date,
      booking_time,
      effectiveEndDate,
      effectiveReturnTime
    );
    const { startExpr, endExpr } = getBookingDateTimeSql('b');
    let candidateCars = [];

    if (resolvedCategoryId) {
      candidateCars = await query(`
        SELECT t.taxi_id, t.category_id, t.taxi_name, t.vehicle_number, t.brand, t.model, t.seats, t.price_per_km, t.availability, t.status
        FROM taxis t
        WHERE t.category_id = ?
          AND t.status = 'Active'
          AND t.seats >= ?
          AND t.taxi_id NOT IN (
            SELECT b.taxi_id
            FROM bookings b
            WHERE b.status = 'Confirmed'
              AND ${startExpr} < ?
              AND ${endExpr} > ?
          )
        ORDER BY (t.availability = 'Available') DESC, t.taxi_id ASC
      `, [resolvedCategoryId, passengerCount, reqEndDT, reqStartDT]);
    } else {
      candidateCars = await query(`
        SELECT t.taxi_id, t.category_id, t.taxi_name, t.vehicle_number, t.brand, t.model, t.seats, t.price_per_km, t.availability, t.status
        FROM taxis t
        WHERE LOWER(TRIM(t.brand)) = LOWER(TRIM(?))
          AND LOWER(TRIM(t.model)) = LOWER(TRIM(?))
          AND t.status = 'Active'
          AND t.seats >= ?
          AND t.taxi_id NOT IN (
            SELECT b.taxi_id
            FROM bookings b
            WHERE b.status = 'Confirmed'
              AND ${startExpr} < ?
              AND ${endExpr} > ?
          )
        ORDER BY (t.availability = 'Available') DESC, t.taxi_id ASC
      `, [categoryObj.brand, categoryObj.model, passengerCount, reqEndDT, reqStartDT]);
    }

    if (!candidateCars || candidateCars.length === 0) {
      return res.status(400).json({
        success: false,
        message: `All vehicles in category '${categoryObj.category_name}' are currently booked for the requested journey date and time. Please choose another time, date, or category.`
      });
    }

    // Pick requested physical taxi if available in candidates, otherwise pick first available candidate
    let assignedTaxi = null;
    if (taxi_id) {
      assignedTaxi = candidateCars.find((c) => String(c.taxi_id) === String(taxi_id)) || candidateCars[0];
    } else {
      assignedTaxi = candidateCars[0];
    }

    // 8. Booking parameters: Transparent per-KM billing on journey completion
    const distanceVal = distance_km ? parseFloat(distance_km) : 0;
    const normalizedCustomerPhone = normalizePhone(phone);
    const validEndDate = effectiveEndDate ? toDateString(effectiveEndDate) : null;
    const validReturnTime = effectiveReturnTime ? formatTo24HourTime(effectiveReturnTime) : null;
    const bookingRate = assignedTaxi.price_per_km ? parseFloat(assignedTaxi.price_per_km) : (categoryObj.price_per_km ? parseFloat(categoryObj.price_per_km) : null);
    const bookingCategoryId = resolvedCategoryId || assignedTaxi.category_id;

    // 9. Save booking in MySQL with status = 'Pending', driver_id = NULL, and vehicle rate snapshot
    const insertSql = `
      INSERT INTO bookings (
        category_id, taxi_id, driver_id, customer_name, phone, booking_date, end_date, return_time, booking_time,
        pickup_location, drop_location, trip_type, passengers, distance_km, rate_per_km,
        total_amount, special_request, status
      )
      VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'Pending')
    `;

    const result = await query(insertSql, [
      bookingCategoryId,
      assignedTaxi.taxi_id,
      customer_name.trim(),
      normalizedCustomerPhone,
      toDateString(booking_date),
      validEndDate,
      validReturnTime,
      formatTo24HourTime(booking_time),
      pickup_location.trim(),
      drop_location.trim(),
      validTripType,
      passengerCount,
      distanceVal,
      bookingRate,
      special_request ? special_request.trim() : null
    ]);

    const bookingId = result.insertId;

    // Fetch full newly created booking with cleanly formatted dates
    const newBookingRows = await query(`
      SELECT b.booking_id,
             b.category_id,
             b.taxi_id,
             b.driver_id,
             b.customer_name,
             b.phone,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
             b.return_time,
             b.booking_time,
             b.pickup_location,
             b.drop_location,
             b.trip_type,
             b.passengers,
             b.distance_km,
             b.rate_per_km,
             COALESCE(b.rate_per_km, t.price_per_km) AS price_per_km,
             b.total_amount,
             b.special_request,
             b.status,
             b.rejection_reason,
             b.admin_note,
             b.created_at,
             COALESCE(vc.category_name, t.taxi_name) AS category_name,
             t.taxi_name,
             t.vehicle_number,
             t.brand,
             t.model,
             t.seats,
             t.image AS taxi_image
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      LEFT JOIN vehicle_categories vc ON b.category_id = vc.category_id
      WHERE b.booking_id = ?
    `, [bookingId]);

    const createdBooking = newBookingRows[0];

    // 10. Generate WhatsApp message & Click-to-Chat URL
    const whatsappMessage = generateBookingWhatsAppMessage(createdBooking);
    const whatsappUrl = getWhatsAppUrl(process.env.WHATSAPP_NUMBER || '', whatsappMessage);

    return res.status(201).json({
      success: true,
      message: 'Your taxi booking request has been submitted successfully!',
      data: {
        booking: createdBooking,
        whatsappMessage,
        whatsappUrl,
        whatsapp_url: whatsappUrl
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Get all bookings with filtering, search, and pagination
 */
async function getAllBookings(req, res, next) {
  try {
    const { status, date, search, page = 1, limit = 20 } = req.query;
    const parsedPage = Number.parseInt(page, 10);
    const parsedLimit = Number.parseInt(limit, 10);
    const pageNum = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const limitNum = Number.isInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(100, parsedLimit) : 20;
    const offset = Math.max(0, (pageNum - 1) * limitNum);

    let whereSql = ' WHERE 1=1';
    const params = [];

    if (status && String(status).trim() && status !== 'All') {
      whereSql += ' AND b.status = ?';
      params.push(String(status).trim());
    }

    if (date && String(date).trim()) {
      whereSql += ' AND b.booking_date = ?';
      params.push(String(date).trim());
    }

    if (search && String(search).trim()) {
      whereSql += ` AND (
        b.booking_id = ? OR
        b.customer_name LIKE ? OR
        b.phone LIKE ? OR
        b.pickup_location LIKE ? OR
        b.drop_location LIKE ? OR
        t.vehicle_number LIKE ? OR
        vc.category_name LIKE ?
      )`;
      const searchTrimmed = String(search).trim();
      const searchWild = `%${searchTrimmed}%`;
      const searchNum = parseInt(searchTrimmed.replace(/\D/g, ''), 10) || 0;
      params.push(searchNum, searchWild, searchWild, searchWild, searchWild, searchWild, searchWild);
    }

    // 1. Clean count query for pagination without subquery column duplication
    const countSql = `
      SELECT COUNT(*) as total
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      LEFT JOIN vehicle_categories vc ON b.category_id = vc.category_id
      ${whereSql}
    `;
    const countResult = await query(countSql, params);
    const total = countResult[0]?.total || 0;

    // 2. Explicit column selection (avoids duplicate column names like booking_date)
    const dataSql = `
      SELECT b.booking_id,
             b.category_id,
             b.taxi_id,
             b.driver_id,
             b.customer_name,
             b.phone,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
             b.return_time,
             b.booking_time,
             b.pickup_location,
             b.drop_location,
             b.trip_type,
             b.passengers,
             b.distance_km,
             b.rate_per_km,
             b.chargeable_days,
             b.driver_allowance,
             b.total_amount,
             b.special_request,
             b.status,
             b.rejection_reason,
             b.admin_note,
             b.created_at,
             COALESCE(vc.category_name, t.taxi_name) AS category_name,
             t.taxi_name,
             t.vehicle_number,
             t.brand,
             t.model,
             t.seats,
             t.image AS taxi_image,
             COALESCE(b.rate_per_km, t.price_per_km, vc.price_per_km) AS price_per_km,
             COALESCE(b.rate_per_km, t.price_per_km, vc.price_per_km) AS rate_per_km,
             d.driver_name,
             d.phone AS driver_phone,
             d.license_number,
             d.driver_photo
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      LEFT JOIN vehicle_categories vc ON b.category_id = vc.category_id
      LEFT JOIN drivers d ON b.driver_id = d.driver_id
      ${whereSql}
      ORDER BY b.booking_id DESC
      LIMIT ${limitNum} OFFSET ${offset}
    `;

    const bookings = await query(dataSql, params);

    return res.status(200).json({
      success: true,
      message: 'Bookings retrieved successfully',
      data: {
        bookings,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1
        }
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Get single booking details
 */
async function getBookingById(req, res, next) {
  try {
    const { id } = req.params;

    const sql = `
      SELECT b.booking_id,
             b.category_id,
             b.taxi_id,
             b.driver_id,
             b.customer_name,
             b.phone,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
             b.return_time,
             b.booking_time,
             b.pickup_location,
             b.drop_location,
             b.trip_type,
             b.passengers,
             b.distance_km,
             b.rate_per_km,
             b.chargeable_days,
             b.driver_allowance,
             b.total_amount,
             b.special_request,
             b.status,
             b.rejection_reason,
             b.admin_note,
             b.created_at,
             COALESCE(vc.category_name, t.taxi_name) AS category_name,
             t.taxi_name,
             t.vehicle_number,
             t.brand,
             t.model,
             t.seats,
             COALESCE(b.rate_per_km, t.price_per_km, vc.price_per_km) AS price_per_km,
             COALESCE(b.rate_per_km, t.price_per_km, vc.price_per_km) AS rate_per_km,
             t.image AS taxi_image,
             t.availability AS taxi_availability,
             d.driver_name,
             d.phone AS driver_phone,
             d.license_number,
             d.address AS driver_address,
             d.driver_photo,
             d.availability AS driver_availability
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      LEFT JOIN vehicle_categories vc ON b.category_id = vc.category_id
      LEFT JOIN drivers d ON b.driver_id = d.driver_id
      WHERE b.booking_id = ?
      LIMIT 1
    `;

    const rows = await query(sql, [id]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: { booking: rows[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Confirm booking with Driver Assignment using MySQL Transaction
 */
async function confirmBooking(req, res, next) {
  const connection = await getConnection();
  try {
    const { id } = req.params;
    const { driver_id, taxi_id: requestedTaxiId } = req.body;

    if (!driver_id) {
      return res.status(400).json({
        success: false,
        message: 'Please select an available driver to confirm this booking.'
      });
    }

    await connection.beginTransaction();

    // 1. Fetch booking with row lock and formatted dates
    const [bookingRows] = await connection.execute(
      `SELECT b.booking_id,
              b.category_id,
              b.taxi_id,
              b.driver_id,
              b.customer_name,
              b.phone,
              DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
              DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
              b.return_time,
              b.booking_time,
              b.pickup_location,
              b.drop_location,
              b.trip_type,
              b.passengers,
              b.distance_km,
              b.total_amount,
              b.special_request,
              b.status,
              b.rejection_reason,
              b.admin_note,
              b.created_at
       FROM bookings b
       WHERE b.booking_id = ?
       FOR UPDATE`,
      [id]
    );

    if (!bookingRows || bookingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    const booking = bookingRows[0];

    if (booking.status !== 'Pending') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot confirm booking in '${booking.status}' state. Only 'Pending' bookings can be confirmed.`
      });
    }

    // 2. Resolve booking date-time range
    const effectiveEndDate = booking.trip_type === 'Round Trip' ? booking.end_date : null;
    const effectiveReturnTime = booking.trip_type === 'Round Trip' ? booking.return_time : null;
    const { startDateTime: reqStartDT, endDateTime: reqEndDT } = getEffectiveDateTimeRange(
      booking.booking_date,
      booking.booking_time,
      effectiveEndDate,
      effectiveReturnTime
    );
    const { startExpr, endExpr } = getBookingDateTimeSql('b');

    // 3. Verify & lock selected driver row (serializes concurrent confirmations on this driver)
    const [driverRows] = await connection.execute(
      'SELECT driver_id, driver_name, phone, license_number, availability, status FROM drivers WHERE driver_id = ? FOR UPDATE',
      [driver_id]
    );

    if (!driverRows || driverRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Selected driver not found.'
      });
    }

    const driver = driverRows[0];

    if (driver.status !== 'Active') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Driver ${driver.driver_name} is marked Inactive.`
      });
    }

    // 4. Date-time overlap check: Ensure driver has no overlapping Confirmed trips
    const [overlappingRows] = await connection.execute(
      `SELECT b.booking_id, b.customer_name,
              DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
              b.booking_time,
              DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
              b.return_time
       FROM bookings b
       WHERE b.driver_id = ?
         AND b.status = 'Confirmed'
         AND b.booking_id != ?
         AND ${startExpr} < ?
         AND ${endExpr} > ?
       FOR UPDATE`,
      [driver.driver_id, id, reqEndDT, reqStartDT]
    );

    if (overlappingRows && overlappingRows.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Driver ${driver.driver_name} is already assigned to another confirmed trip (#JT${overlappingRows[0].booking_id}) during this date/time.`
      });
    }

    // 5. Physical vehicle assignment & lock (serializes concurrent confirmations on this vehicle)
    const targetTaxiId = requestedTaxiId || booking.taxi_id;
    const [taxiRows] = await connection.execute(
      'SELECT taxi_id, category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, availability, status FROM taxis WHERE taxi_id = ? FOR UPDATE',
      [targetTaxiId]
    );

    if (!taxiRows || taxiRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assigned vehicle not found.'
      });
    }

    let assignedTaxi = taxiRows[0];

    // Check if the chosen physical vehicle has overlapping Confirmed bookings with another trip
    const [overlappingTaxiRows] = await connection.execute(
      `SELECT b.booking_id, b.customer_name
       FROM bookings b
       WHERE b.taxi_id = ?
         AND b.status = 'Confirmed'
         AND b.booking_id != ?
         AND ${startExpr} < ?
         AND ${endExpr} > ?
       FOR UPDATE`,
      [assignedTaxi.taxi_id, id, reqEndDT, reqStartDT]
    );

    if (overlappingTaxiRows && overlappingTaxiRows.length > 0) {
      if (requestedTaxiId) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Vehicle ${assignedTaxi.taxi_name} (${assignedTaxi.vehicle_number}) is already assigned to another confirmed trip (#JT${overlappingTaxiRows[0].booking_id}) during this date/time.`
        });
      }

      // If system was checking default booking.taxi_id, try to find an available alternative in the category
      const catId = assignedTaxi.category_id || booking.category_id;
      let altTaxiRows = [];
      if (catId) {
        const { startExpr: b2Start, endExpr: b2End } = getBookingDateTimeSql('b2');
        const [rows] = await connection.execute(
          `SELECT t.taxi_id, t.category_id, t.taxi_name, t.vehicle_number, t.brand, t.model
           FROM taxis t
           WHERE t.category_id = ?
             AND t.status = 'Active'
             AND t.seats >= ?
             AND t.taxi_id != ?
             AND t.taxi_id NOT IN (
               SELECT b2.taxi_id
               FROM bookings b2
               WHERE b2.status = 'Confirmed'
                 AND b2.booking_id != ?
                 AND ${b2Start} < ?
                 AND ${b2End} > ?
             )
           LIMIT 1
           FOR UPDATE`,
          [catId, booking.passengers || 1, assignedTaxi.taxi_id, id, reqEndDT, reqStartDT]
        );
        altTaxiRows = rows;
      }

      if (altTaxiRows && altTaxiRows.length > 0) {
        assignedTaxi = altTaxiRows[0];
      } else {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Vehicle ${assignedTaxi.taxi_name} (${assignedTaxi.vehicle_number}) is already assigned to another confirmed trip during this date/time.`
        });
      }
    }

    // 6. Update Booking -> Confirmed, assign driver and assigned physical vehicle
    const finalCatId = assignedTaxi.category_id || booking.category_id;
    await connection.execute(
      "UPDATE bookings SET status = 'Confirmed', driver_id = ?, taxi_id = ?, category_id = ?, rejection_reason = NULL WHERE booking_id = ?",
      [driver.driver_id, assignedTaxi.taxi_id, finalCatId, id]
    );

    await connection.commit();

    // Prepare response data with WhatsApp message
    const confirmedBooking = {
      ...booking,
      status: 'Confirmed',
      category_id: finalCatId,
      taxi_id: assignedTaxi.taxi_id,
      taxi_name: assignedTaxi.taxi_name,
      vehicle_number: assignedTaxi.vehicle_number,
      driver_id: driver.driver_id,
      driver_name: driver.driver_name,
      driver_phone: driver.phone
    };

    const whatsappMessage = generateConfirmationWhatsAppMessage(confirmedBooking);
    const whatsappUrl = getWhatsAppUrl(booking.phone, whatsappMessage);

    return res.status(200).json({
      success: true,
      message: `Booking #JT${id} confirmed successfully! Driver ${driver.driver_name} assigned.`,
      data: {
        booking: confirmedBooking,
        whatsappMessage,
        whatsappUrl
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Admin: Reject booking with required reason
 */
async function rejectBooking(req, res, next) {
  try {
    const { id } = req.params;
    const { rejection_reason } = req.body;

    if (!rejection_reason || !rejection_reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required.'
      });
    }

    const bookingRows = await query(`
      SELECT b.booking_id,
             b.taxi_id,
             b.driver_id,
             b.customer_name,
             b.phone,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
             b.return_time,
             b.booking_time,
             b.pickup_location,
             b.drop_location,
             b.trip_type,
             b.passengers,
             b.distance_km,
             b.total_amount,
             b.special_request,
             b.status,
             b.rejection_reason,
             b.admin_note,
             b.created_at,
             t.taxi_name,
             t.vehicle_number
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      WHERE b.booking_id = ?
      LIMIT 1
    `, [id]);

    if (!bookingRows || bookingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    const booking = bookingRows[0];

    if (booking.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `Only 'Pending' bookings can be rejected. Current status: ${booking.status}`
      });
    }

    const trimmedReason = rejection_reason.trim();

    await query(
      "UPDATE bookings SET status = 'Rejected', rejection_reason = ?, driver_id = NULL WHERE booking_id = ?",
      [trimmedReason, id]
    );

    const whatsappMessage = generateRejectionWhatsAppMessage(booking, trimmedReason);
    const whatsappUrl = getWhatsAppUrl(booking.phone, whatsappMessage);

    return res.status(200).json({
      success: true,
      message: `Booking #JT${id} has been rejected.`,
      data: {
        booking_id: id,
        status: 'Rejected',
        rejection_reason: trimmedReason,
        whatsappMessage,
        whatsappUrl
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Complete a trip with Trip Price Calculator using MySQL Transaction
 */
async function completeBooking(req, res, next) {
  const connection = await getConnection();
  try {
    const { id } = req.params;
    const rawKm = req.body.actual_km !== undefined ? req.body.actual_km : req.body.distance_km;
    const hasExplicitDays = req.body.chargeable_days !== undefined && req.body.chargeable_days !== null && req.body.chargeable_days !== '';

    const actualKm = parseFloat(rawKm);

    if (isNaN(actualKm) || actualKm <= 0 || actualKm > 100000) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid positive number for Actual Travelled KM.'
      });
    }

    if (hasExplicitDays) {
      const parsedDays = parseInt(req.body.chargeable_days, 10);
      if (isNaN(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        return res.status(400).json({
          success: false,
          message: 'Chargeable days must be a valid integer of at least 1.'
        });
      }
    }

    await connection.beginTransaction();

    const [bookingRows] = await connection.execute(
      `SELECT b.*,
              DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS formatted_start_date,
              DATE_FORMAT(b.end_date, '%Y-%m-%d') AS formatted_end_date,
              t.price_per_km AS taxi_rate,
              vc.price_per_km AS category_rate
       FROM bookings b
       LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
       LEFT JOIN vehicle_categories vc ON b.category_id = vc.category_id
       WHERE b.booking_id = ?
       FOR UPDATE`,
      [id]
    );

    if (!bookingRows || bookingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    const booking = bookingRows[0];

    let computedDefaultDays = 1;
    if (booking.formatted_start_date && booking.formatted_end_date) {
      const [sY, sM, sD] = booking.formatted_start_date.split('-').map(Number);
      const [eY, eM, eD] = booking.formatted_end_date.split('-').map(Number);
      const sUtc = Date.UTC(sY, sM - 1, sD);
      const eUtc = Date.UTC(eY, eM - 1, eD);
      if (!isNaN(sUtc) && !isNaN(eUtc) && eUtc >= sUtc) {
        computedDefaultDays = Math.max(1, Math.round((eUtc - sUtc) / (1000 * 60 * 60 * 24)));
      }
    }

    const chargeableDays = hasExplicitDays ? parseInt(req.body.chargeable_days, 10) : computedDefaultDays;

    if (booking.status !== 'Confirmed') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Only 'Confirmed' bookings can be completed. Current status: ${booking.status}`
      });
    }

    const ratePerKm = parseFloat(booking.rate_per_km ?? booking.taxi_rate ?? booking.category_rate ?? 0);
    if (isNaN(ratePerKm) || ratePerKm <= 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Vehicle rate per KM is missing or invalid for this booking.'
      });
    }

    const distanceCharge = Math.round(actualKm * ratePerKm * 100) / 100;
    const driverAllowance = Math.round(chargeableDays * 300 * 100) / 100;
    const totalAmount = Math.round((distanceCharge + driverAllowance) * 100) / 100;

    // 1. Mark booking Completed and save calculated fare details
    await connection.execute(
      `UPDATE bookings
       SET status = 'Completed',
           distance_km = ?,
           rate_per_km = ?,
           chargeable_days = ?,
           driver_allowance = ?,
           total_amount = ?
       WHERE booking_id = ?`,
      [actualKm, ratePerKm, chargeableDays, driverAllowance, totalAmount, id]
    );

    // 2. Release driver back to Available
    if (booking.driver_id) {
      await connection.execute(
        "UPDATE drivers SET availability = 'Available' WHERE driver_id = ?",
        [booking.driver_id]
      );
    }

    // 3. Release taxi back to Available
    if (booking.taxi_id) {
      await connection.execute(
        "UPDATE taxis SET availability = 'Available' WHERE taxi_id = ?",
        [booking.taxi_id]
      );
    }

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: `Trip #JT${id} completed! Final Fare: ₹${totalAmount.toFixed(2)}.`,
      data: {
        booking_id: Number(id),
        status: 'Completed',
        actual_km: actualKm,
        rate_per_km: ratePerKm,
        distance_charge: distanceCharge,
        chargeable_days: chargeableDays,
        driver_allowance: driverAllowance,
        total_amount: totalAmount
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Admin: Cancel a booking using MySQL Transaction
 */
async function cancelBooking(req, res, next) {
  const connection = await getConnection();
  try {
    const { id } = req.params;
    const { admin_note } = req.body;

    await connection.beginTransaction();

    const [bookingRows] = await connection.execute(
      'SELECT * FROM bookings WHERE booking_id = ? FOR UPDATE',
      [id]
    );

    if (!bookingRows || bookingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    const booking = bookingRows[0];

    if (booking.status === 'Cancelled' || booking.status === 'Completed') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a booking that is already '${booking.status}'.`
      });
    }

    // 1. Mark booking Cancelled
    await connection.execute(
      "UPDATE bookings SET status = 'Cancelled', admin_note = ? WHERE booking_id = ?",
      [admin_note ? admin_note.trim() : booking.admin_note, id]
    );

    // 2. If a driver was assigned, release back to Available
    if (booking.driver_id) {
      await connection.execute(
        "UPDATE drivers SET availability = 'Available' WHERE driver_id = ?",
        [booking.driver_id]
      );
    }

    // 3. If taxi was held, release back to Available
    if (booking.taxi_id) {
      await connection.execute(
        "UPDATE taxis SET availability = 'Available' WHERE taxi_id = ?",
        [booking.taxi_id]
      );
    }

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: `Booking #JT${id} cancelled. Assigned assets have been released.`
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Admin: Reassign physical car for a booking (Pending or Confirmed)
 */
async function reassignTaxi(req, res, next) {
  const connection = await getConnection();
  try {
    const { id } = req.params;
    const { taxi_id } = req.body;

    if (!taxi_id) {
      return res.status(400).json({
        success: false,
        message: 'Please provide the physical taxi ID to assign.'
      });
    }

    await connection.beginTransaction();

    const [bookingRows] = await connection.execute(
      `SELECT b.booking_id, b.category_id, b.taxi_id, b.status, b.passengers, b.trip_type,
              DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
              DATE_FORMAT(b.end_date, '%Y-%m-%d') AS end_date,
              b.booking_time,
              b.return_time
       FROM bookings b
       WHERE b.booking_id = ?
       FOR UPDATE`,
      [id]
    );

    if (!bookingRows || bookingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const booking = bookingRows[0];
    if (booking.status !== 'Pending' && booking.status !== 'Confirmed') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot reassign vehicle for booking in '${booking.status}' status. Only Pending or Confirmed bookings allow vehicle reassignment.`
      });
    }

    // Fetch target taxi
    const [taxiRows] = await connection.execute(
      `SELECT * FROM taxis WHERE taxi_id = ? FOR UPDATE`,
      [taxi_id]
    );

    if (!taxiRows || taxiRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Target vehicle not found' });
    }

    const targetTaxi = taxiRows[0];
    if (targetTaxi.status !== 'Active') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `Vehicle ${targetTaxi.vehicle_number} is marked Inactive.` });
    }

    // Check seating capacity
    if (booking.passengers && targetTaxi.seats < booking.passengers) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Vehicle ${targetTaxi.vehicle_number} has ${targetTaxi.seats} seats, but booking requires ${booking.passengers} seats.`
      });
    }

    // Overlap check (date & time aware)
    const effectiveEndDate = booking.trip_type === 'Round Trip' ? booking.end_date : null;
    const effectiveReturnTime = booking.trip_type === 'Round Trip' ? booking.return_time : null;
    const { startDateTime: reqStartDT, endDateTime: reqEndDT } = getEffectiveDateTimeRange(
      booking.booking_date,
      booking.booking_time,
      effectiveEndDate,
      effectiveReturnTime
    );
    const { startExpr, endExpr } = getBookingDateTimeSql('b');
    const [overlaps] = await connection.execute(
      `SELECT b.booking_id FROM bookings b
       WHERE b.taxi_id = ?
         AND b.status = 'Confirmed'
         AND b.booking_id != ?
         AND ${startExpr} < ?
         AND ${endExpr} > ?
       FOR UPDATE`,
      [targetTaxi.taxi_id, id, reqEndDT, reqStartDT]
    );

    if (overlaps && overlaps.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Vehicle ${targetTaxi.vehicle_number} already has an overlapping confirmed trip on these dates.`
      });
    }

    // Update booking taxi_id and optionally category_id
    const newCatId = targetTaxi.category_id || booking.category_id;
    await connection.execute(
      `UPDATE bookings SET taxi_id = ?, category_id = ? WHERE booking_id = ?`,
      [targetTaxi.taxi_id, newCatId, id]
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: `Vehicle successfully assigned to ${targetTaxi.taxi_name} (${targetTaxi.vehicle_number})`,
      data: {
        booking_id: id,
        category_id: newCatId,
        taxi_id: targetTaxi.taxi_id,
        vehicle_number: targetTaxi.vehicle_number,
        taxi_name: targetTaxi.taxi_name
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  createBooking,
  getAllBookings,
  getBookingById,
  confirmBooking,
  rejectBooking,
  completeBooking,
  cancelBooking,
  reassignTaxi
};
