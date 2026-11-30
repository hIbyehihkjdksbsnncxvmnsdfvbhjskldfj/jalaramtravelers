const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'jalaram_travelers_jwt_super_secret_key_2026';

/**
 * Middleware to protect Admin-only API routes
 */
async function requireAdmin(req, res, next) {
  try {
    let headerToken = null;
    let cookieToken = null;

    // Check Authorization header first (explicitly attached by client request interceptor)
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      headerToken = req.headers.authorization.split(' ')[1];
    }
    // Check HTTP-only cookie
    if (req.cookies && req.cookies.admin_token) {
      cookieToken = req.cookies.admin_token;
    }

    const candidateTokens = [headerToken, cookieToken].filter(Boolean);

    if (candidateTokens.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in as admin.'
      });
    }

    let decoded = null;
    let lastError = null;

    // Verify candidates - if one is valid, accept it
    for (const tokenCandidate of candidateTokens) {
      try {
        decoded = jwt.verify(tokenCandidate, JWT_SECRET);
        if (decoded && decoded.admin_id) break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!decoded || !decoded.admin_id) {
      if (lastError && lastError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please log in again.'
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid authorization token.'
      });
    }

    // Verify admin still exists in database
    const rows = await query('SELECT admin_id, username, created_at FROM admins WHERE admin_id = ? LIMIT 1', [decoded.admin_id]);

    if (!rows || rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Admin account not found or deactivated.'
      });
    }

    req.admin = rows[0]; // Password is NEVER attached to req.admin
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authorization token.'
    });
  }
}

module.exports = {
  requireAdmin,
  JWT_SECRET
};
