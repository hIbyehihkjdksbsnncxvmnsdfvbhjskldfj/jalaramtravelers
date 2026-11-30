const { query } = require('../config/db');

const Admin = {
  tableName: 'admins',

  async findByUsername(username) {
    const rows = await query('SELECT * FROM admins WHERE username = ? LIMIT 1', [username]);
    return rows[0] || null;
  },

  async findById(id) {
    const rows = await query('SELECT admin_id, username, created_at FROM admins WHERE admin_id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  async findAll() {
    return await query('SELECT admin_id, username, created_at FROM admins ORDER BY admin_id ASC');
  }
};

module.exports = Admin;
