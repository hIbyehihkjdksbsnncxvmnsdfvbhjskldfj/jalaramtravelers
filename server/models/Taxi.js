const { query } = require('../config/db');

const Taxi = {
  tableName: 'taxis',

  async findAll(options = {}) {
    let sql = 'SELECT * FROM taxis WHERE 1=1';
    const params = [];
    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }
    if (options.availability) {
      sql += ' AND availability = ?';
      params.push(options.availability);
    }
    sql += ' ORDER BY taxi_id DESC';
    return await query(sql, params);
  },

  async findById(id) {
    const rows = await query('SELECT * FROM taxis WHERE taxi_id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  async findByVehicleNumber(vehicleNumber) {
    const rows = await query('SELECT * FROM taxis WHERE vehicle_number = ? LIMIT 1', [vehicleNumber]);
    return rows[0] || null;
  }
};

module.exports = Taxi;
