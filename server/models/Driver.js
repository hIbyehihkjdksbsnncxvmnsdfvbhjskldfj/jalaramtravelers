const { query } = require('../config/db');

const Driver = {
  tableName: 'drivers',

  async findAll(options = {}) {
    let sql = 'SELECT * FROM drivers WHERE 1=1';
    const params = [];
    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }
    sql += ' ORDER BY driver_name ASC';
    return await query(sql, params);
  },

  async findById(id) {
    const rows = await query('SELECT * FROM drivers WHERE driver_id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  async findByLicense(licenseNumber) {
    const rows = await query('SELECT * FROM drivers WHERE license_number = ? LIMIT 1', [licenseNumber]);
    return rows[0] || null;
  }
};

module.exports = Driver;
