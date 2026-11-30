const { query } = require('../config/db');
const { validatePhone, normalizePhone } = require('../utils/validators');

/**
 * Customer: Submit contact form
 */
async function submitContactMessage(req, res, next) {
  try {
    const { name, phone, message } = req.body;

    if (!name || !phone || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, Phone number, and Message are required'
      });
    }

    if (!validatePhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit Indian mobile number'
      });
    }

    const normalizedCustomerPhone = normalizePhone(phone);

    const insertSql = `
      INSERT INTO contact_messages (name, phone, message, status)
      VALUES (?, ?, ?, 'New')
    `;

    const result = await query(insertSql, [
      name.trim(),
      normalizedCustomerPhone,
      message.trim()
    ]);

    const newMessage = await query('SELECT * FROM contact_messages WHERE message_id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your message has been received. Our team will contact you shortly.',
      data: { message: newMessage[0] }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Get all contact messages
 */
async function getAllContactMessages(req, res, next) {
  try {
    const { status, search } = req.query;
    let sql = 'SELECT * FROM contact_messages WHERE 1=1';
    const params = [];

    if (status && status !== 'All') {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (search) {
      sql += ' AND (name LIKE ? OR phone LIKE ? OR message LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY created_at DESC';

    const messages = await query(sql, params);

    return res.status(200).json({
      success: true,
      message: 'Contact messages retrieved successfully',
      data: { messages }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Mark message as Read
 */
async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;
    await query("UPDATE contact_messages SET status = 'Read' WHERE message_id = ?", [id]);
    return res.status(200).json({
      success: true,
      message: 'Message marked as Read'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Mark message as Replied
 */
async function markAsReplied(req, res, next) {
  try {
    const { id } = req.params;
    await query("UPDATE contact_messages SET status = 'Replied' WHERE message_id = ?", [id]);
    return res.status(200).json({
      success: true,
      message: 'Message marked as Replied'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Delete contact message
 */
async function deleteContactMessage(req, res, next) {
  try {
    const { id } = req.params;
    await query('DELETE FROM contact_messages WHERE message_id = ?', [id]);
    return res.status(200).json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  submitContactMessage,
  getAllContactMessages,
  markAsRead,
  markAsReplied,
  deleteContactMessage
};
