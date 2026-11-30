import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Initialize state from sessionStorage for browser-session lifetime
  const [admin, setAdmin] = useState(() => {
    try {
      const savedUser = sessionStorage.getItem('jt_admin_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem('jt_admin_token') || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Check current session on mount with robust try/catch/finally
  const checkAuth = useCallback(async () => {
    try {
      // Clean up legacy persistent localStorage keys if any exist
      try {
        localStorage.removeItem('jt_admin_token');
        localStorage.removeItem('jt_admin_user');
      } catch (e) {
        // ignore storage errors
      }

      const savedToken = sessionStorage.getItem('jt_admin_token');

      // If no token exists in sessionStorage, complete initialization immediately (no wasted API request)
      if (!savedToken) {
        setAdmin(null);
        setToken(null);
        return;
      }

      // Verify the saved token with the backend
      const response = await api.get('/auth/me');
      if (response.data && response.data.success && response.data.data?.admin) {
        setAdmin(response.data.data.admin);
        setToken(savedToken);
        try {
          sessionStorage.setItem('jt_admin_user', JSON.stringify(response.data.data.admin));
        } catch (e) {
          // ignore storage error
        }
      } else {
        setAdmin(null);
        setToken(null);
        try {
          sessionStorage.removeItem('jt_admin_token');
          sessionStorage.removeItem('jt_admin_user');
        } catch (e) {
          // ignore storage error
        }
      }
    } catch (err) {
      // If verification fails or token is expired, clean session
      setAdmin(null);
      setToken(null);
      try {
        sessionStorage.removeItem('jt_admin_token');
        sessionStorage.removeItem('jt_admin_user');
      } catch (e) {
        // ignore storage error
      }
    } finally {
      // Ensure loading state ALWAYS completes
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Admin login action (browser-session-based storage)
  const login = async (username, password) => {
    try {
      const response = await api.post('/auth/login', { username, password });
      if (response.data && response.data.success) {
        const { admin: adminData, token: authToken } = response.data.data;
        try {
          sessionStorage.setItem('jt_admin_token', authToken);
          sessionStorage.setItem('jt_admin_user', JSON.stringify(adminData));
          localStorage.removeItem('jt_admin_token');
          localStorage.removeItem('jt_admin_user');
        } catch (e) {
          // ignore storage error
        }
        setAdmin(adminData);
        setToken(authToken);
        setLoading(false);
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data?.message || 'Login failed' };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Invalid username or password'
      };
    }
  };

  // Admin logout action (clears browser session completely)
  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.warn('Logout request warning:', err.message);
    } finally {
      try {
        sessionStorage.removeItem('jt_admin_token');
        sessionStorage.removeItem('jt_admin_user');
        localStorage.removeItem('jt_admin_token');
        localStorage.removeItem('jt_admin_user');
      } catch (e) {
        // ignore storage error
      }
      setAdmin(null);
      setToken(null);
      setLoading(false);
    }
  };

  // Update admin credentials (plain-text username and password)
  const updateCredentials = async (currentPassword, newUsername, newPassword) => {
    try {
      const response = await api.put('/auth/credentials', {
        currentPassword,
        newUsername,
        newPassword
      });
      if (response.data && response.data.success) {
        const { admin: updatedAdmin, token: newToken } = response.data.data;
        setAdmin((prev) => ({ ...prev, ...updatedAdmin }));
        if (newToken) {
          setToken(newToken);
          try {
            sessionStorage.setItem('jt_admin_token', newToken);
            sessionStorage.setItem('jt_admin_user', JSON.stringify(updatedAdmin));
          } catch (e) {
            // ignore storage error
          }
        }
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data?.message || 'Update failed' };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Failed to update credentials'
      };
    }
  };

  // Get all admin users
  const fetchAdminUsers = async () => {
    try {
      const response = await api.get('/auth/users');
      if (response.data && response.data.success) {
        return { success: true, admins: response.data.data.admins };
      }
      return { success: false, admins: [] };
    } catch (err) {
      return { success: false, message: err.message || 'Failed to load admins', admins: [] };
    }
  };

  // Create a new admin user (plain-text password)
  const createAdminUser = async (username, password) => {
    try {
      const response = await api.post('/auth/users', { username, password });
      if (response.data && response.data.success) {
        return { success: true, message: response.data.message, admin: response.data.data.admin };
      }
      return { success: false, message: response.data?.message || 'Failed to create admin' };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Failed to create admin user'
      };
    }
  };

  // Delete an admin user
  const deleteAdminUser = async (adminId) => {
    try {
      const response = await api.delete(`/auth/users/${adminId}`);
      if (response.data && response.data.success) {
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data?.message || 'Failed to delete admin' };
    } catch (err) {
      return {
        success: false,
        message: err.message || 'Failed to delete admin'
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        token,
        isAuthenticated: !!admin && !!token,
        loading,
        login,
        logout,
        updateCredentials,
        fetchAdminUsers,
        createAdminUser,
        deleteAdminUser,
        checkAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
