const { query } = require('../config/db');

const ContactMessage = {
  tableName: 'contact_messages',

  async findAll(status = null) {
    if (status) {
      return await query('SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC', [status]);
    }
    return await query('SELECT * FROM contact_messages ORDER BY created_at DESC');
  },

  async findById(id) {
    const rows = await query('SELECT * FROM contact_messages WHERE message_id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }
};

module.exports = ContactMessage;
