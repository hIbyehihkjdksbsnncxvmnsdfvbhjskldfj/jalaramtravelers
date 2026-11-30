const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { JWT_SECRET } = require('../middleware/authMiddleware');

/**
 * Admin Login
 * Compares plain-text password directly with MySQL database password
 */
async function login(req, res, next) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    const trimmedUsername = String(username).trim();
    const rows = await query('SELECT admin_id, username, password, created_at FROM admins WHERE username = ? LIMIT 1', [trimmedUsername]);

    if (!rows || rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    const admin = rows[0];

    // Direct plain-text password check as per project specifications
    if (admin.password !== password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    // Sign JWT token
    const token = jwt.sign(
      { admin_id: admin.admin_id, username: admin.username },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Set HTTP-only cookie with browser session lifetime (no maxAge = cleared when browser closes)
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('admin_token', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax'
    });

    // Never return the password in response
    return res.status(200).json({
      success: true,
      message: 'Admin login successful',
      data: {
        admin: {
          admin_id: admin.admin_id,
          username: admin.username,
          created_at: admin.created_at
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Admin Logout
 */
async function logout(req, res, next) {
  try {
    const isProduction = process.env.NODE_ENV === 'production';
    res.clearCookie('admin_token', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax'
    });
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get current authenticated admin profile
 */
async function getMe(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      data: {
        admin: req.admin
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update Admin Credentials (Admin Name / Password)
 * Stored and compared as plain-text as requested (no hashing)
 */
async function updateCredentials(req, res, next) {
  try {
    const adminId = req.admin.admin_id;
    const { currentPassword, newUsername, newPassword } = req.body;

    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is required to update credentials'
      });
    }

    // Fetch existing admin record to verify current plain-text password
    const rows = await query('SELECT admin_id, username, password FROM admins WHERE admin_id = ? LIMIT 1', [adminId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    const currentAdmin = rows[0];

    // Plain-text check - no hash comparison
    if (currentAdmin.password !== currentPassword) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    const updatedUsername = newUsername && String(newUsername).trim() ? String(newUsername).trim() : currentAdmin.username;
    const updatedPassword = newPassword && String(newPassword).trim() ? String(newPassword).trim() : currentAdmin.password;

    if (!updatedUsername) {
      return res.status(400).json({
        success: false,
        message: 'Admin name (username) cannot be empty'
      });
    }

    if (!updatedPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password cannot be empty'
      });
    }

    // Check if new username is already taken by another admin
    if (updatedUsername !== currentAdmin.username) {
      const existing = await query('SELECT admin_id FROM admins WHERE username = ? AND admin_id != ? LIMIT 1', [updatedUsername, adminId]);
      if (existing && existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'This admin name is already in use by another account'
        });
      }
    }

    // Update credentials in MySQL with direct plain text (NO hash)
    await query(
      'UPDATE admins SET username = ?, password = ? WHERE admin_id = ?',
      [updatedUsername, updatedPassword, adminId]
    );

    // Re-issue JWT token with updated username
    const token = jwt.sign(
      { admin_id: adminId, username: updatedUsername },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Update HTTP-only cookie with browser session lifetime (no maxAge = cleared when browser closes)
    res.cookie('admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax'
    });

    return res.status(200).json({
      success: true,
      message: 'Admin name and password updated successfully (plain-text saved)',
      data: {
        admin: {
          admin_id: adminId,
          username: updatedUsername
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all registered admin users
 */
async function getAllAdminUsers(req, res, next) {
  try {
    const rows = await query('SELECT admin_id, username, created_at FROM admins ORDER BY admin_id ASC');
    return res.status(200).json({
      success: true,
      data: {
        admins: rows || []
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create a new Admin User
 * Plain-text password stored directly in database (no hashing)
 */
async function createAdminUser(req, res, next) {
  try {
    const { username, password } = req.body;

    if (!username || !String(username).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Admin username is required'
      });
    }

    if (!password || !String(password).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }

    const trimmedUsername = String(username).trim();
    const plainPassword = String(password).trim();

    // Check if username already exists
    const existing = await query('SELECT admin_id FROM admins WHERE username = ? LIMIT 1', [trimmedUsername]);
    if (existing && existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An admin with this username already exists'
      });
    }

    // Insert new admin with direct plain-text password (no hash)
    const result = await query(
      'INSERT INTO admins (username, password) VALUES (?, ?)',
      [trimmedUsername, plainPassword]
    );

    return res.status(201).json({
      success: true,
      message: `Admin user '${trimmedUsername}' created successfully (plain-text password saved)`,
      data: {
        admin: {
          admin_id: result.insertId,
          username: trimmedUsername,
          created_at: new Date()
        }
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete an Admin User
 */
async function deleteAdminUser(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);
    const requestingAdminId = req.admin.admin_id;

    if (!targetId || isNaN(targetId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid Admin ID is required'
      });
    }

    if (targetId === requestingAdminId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own admin account while logged in'
      });
    }

    // Check total admin count to avoid deleting the only admin
    const countRows = await query('SELECT COUNT(*) as count FROM admins');
    if (countRows[0].count <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete the only remaining admin account'
      });
    }

    const result = await query('DELETE FROM admins WHERE admin_id = ?', [targetId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Admin user deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  login,
  logout,
  getMe,
  updateCredentials,
  getAllAdminUsers,
  createAdminUser,
  deleteAdminUser
};
