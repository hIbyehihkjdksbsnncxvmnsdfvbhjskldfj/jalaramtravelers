const { query } = require('../config/db');

const Booking = {
  tableName: 'bookings',

  async findById(id) {
    const rows = await query('SELECT * FROM bookings WHERE booking_id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  async findByStatus(status) {
    return await query('SELECT * FROM bookings WHERE status = ? ORDER BY booking_id DESC', [status]);
  }
};

module.exports = Booking;
