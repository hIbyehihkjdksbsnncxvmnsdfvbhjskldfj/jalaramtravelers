const { query } = require('../config/db');

/**
 * Admin Dashboard Statistics
 */
async function getDashboardStats(req, res, next) {
  try {
    // 1. Booking counts by status
    const bookingStats = await query(`
      SELECT
        COUNT(*) AS total_bookings,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_bookings,
        SUM(CASE WHEN status = 'Confirmed' THEN 1 ELSE 0 END) AS confirmed_bookings,
        SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected_bookings,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_bookings,
        SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_bookings,
        SUM(CASE WHEN status IN ('Completed', 'Confirmed') THEN total_amount ELSE 0 END) AS total_revenue
      FROM bookings
    `);

    // 2. Taxi counts
    const taxiStats = await query(`
      SELECT
        COUNT(*) AS total_taxis,
        SUM(CASE WHEN availability = 'Available' AND status = 'Active' THEN 1 ELSE 0 END) AS available_taxis,
        SUM(CASE WHEN availability = 'Unavailable' THEN 1 ELSE 0 END) AS unavailable_taxis,
        SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active_taxis,
        SUM(CASE WHEN status = 'Inactive' THEN 1 ELSE 0 END) AS inactive_taxis
      FROM taxis
    `);

    // 3. Driver counts (availability dynamically calculated from active Confirmed bookings today)
    const driverStats = await query(`
      SELECT
        COUNT(DISTINCT d.driver_id) AS total_drivers,
        SUM(CASE WHEN d.status = 'Active' THEN 1 ELSE 0 END) AS active_drivers,
        SUM(CASE WHEN d.status = 'Inactive' THEN 1 ELSE 0 END) AS inactive_drivers,
        COUNT(DISTINCT CASE
          WHEN d.status = 'Active' AND b.booking_id IS NOT NULL THEN d.driver_id
          ELSE NULL
        END) AS busy_drivers_today
      FROM drivers d
      LEFT JOIN bookings b ON d.driver_id = b.driver_id
        AND b.status = 'Confirmed'
        AND b.booking_date <= CURRENT_DATE()
        AND (CASE WHEN b.end_date IS NOT NULL AND b.end_date > b.booking_date THEN b.end_date ELSE DATE_ADD(b.booking_date, INTERVAL 1 DAY) END) > CURRENT_DATE()
    `);

    // 4. Contact message counts
    const contactStats = await query(`
      SELECT
        COUNT(*) AS total_messages,
        SUM(CASE WHEN status = 'New' THEN 1 ELSE 0 END) AS new_messages,
        SUM(CASE WHEN status = 'Read' THEN 1 ELSE 0 END) AS read_messages,
        SUM(CASE WHEN status = 'Replied' THEN 1 ELSE 0 END) AS replied_messages
      FROM contact_messages
    `);

    // 5. Recent 5 bookings
    const recentBookings = await query(`
      SELECT b.booking_id, b.customer_name, b.phone, b.booking_date, b.booking_time,
             b.pickup_location, b.drop_location, b.total_amount, b.status, b.created_at,
             t.taxi_name, t.vehicle_number,
             d.driver_name
      FROM bookings b
      LEFT JOIN taxis t ON b.taxi_id = t.taxi_id
      LEFT JOIN drivers d ON b.driver_id = d.driver_id
      ORDER BY b.booking_id DESC
      LIMIT 5
    `);

    // 6. Recent 5 messages
    const recentMessages = await query(`
      SELECT message_id, name, phone, message, status, created_at
      FROM contact_messages
      ORDER BY message_id DESC
      LIMIT 5
    `);

    const totalActiveDrivers = parseInt(driverStats[0]?.active_drivers || 0, 10);
    const busyDriversToday = parseInt(driverStats[0]?.busy_drivers_today || 0, 10);
    const inactiveDrivers = parseInt(driverStats[0]?.inactive_drivers || 0, 10);

    return res.status(200).json({
      success: true,
      data: {
        bookings: {
          total: parseInt(bookingStats[0]?.total_bookings || 0, 10),
          pending: parseInt(bookingStats[0]?.pending_bookings || 0, 10),
          confirmed: parseInt(bookingStats[0]?.confirmed_bookings || 0, 10),
          rejected: parseInt(bookingStats[0]?.rejected_bookings || 0, 10),
          completed: parseInt(bookingStats[0]?.completed_bookings || 0, 10),
          cancelled: parseInt(bookingStats[0]?.cancelled_bookings || 0, 10),
          revenue: parseFloat(bookingStats[0]?.total_revenue || 0)
        },
        taxis: {
          total: parseInt(taxiStats[0]?.total_taxis || 0, 10),
          available: parseInt(taxiStats[0]?.available_taxis || 0, 10),
          unavailable: parseInt(taxiStats[0]?.unavailable_taxis || 0, 10),
          active: parseInt(taxiStats[0]?.active_taxis || 0, 10),
          inactive: parseInt(taxiStats[0]?.inactive_taxis || 0, 10)
        },
        drivers: {
          total: parseInt(driverStats[0]?.total_drivers || 0, 10),
          available: Math.max(0, totalActiveDrivers - busyDriversToday),
          unavailable: busyDriversToday + inactiveDrivers,
          active: totalActiveDrivers,
          inactive: inactiveDrivers
        },
        messages: {
          total: parseInt(contactStats[0]?.total_messages || 0, 10),
          new: parseInt(contactStats[0]?.new_messages || 0, 10),
          read: parseInt(contactStats[0]?.read_messages || 0, 10),
          replied: parseInt(contactStats[0]?.replied_messages || 0, 10)
        },
        counts: {
          total_bookings: parseInt(bookingStats[0]?.total_bookings || 0, 10),
          active_taxis: parseInt(taxiStats[0]?.active_taxis || 0, 10)
        },
        recentBookings: Array.isArray(recentBookings) ? recentBookings : [],
        recentMessages: Array.isArray(recentMessages) ? recentMessages : []
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboardStats
};
