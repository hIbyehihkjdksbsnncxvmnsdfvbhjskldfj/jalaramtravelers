import axios from 'axios';

// Create centralized Axios instance with timeout and cookie support
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true, // Sends HTTP-only cookies
  timeout: 15000, // 15-second safeguard against hung requests
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach token from sessionStorage if present as backup
api.interceptors.request.use(
  (config) => {
    try {
      const token = sessionStorage.getItem('jt_admin_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // Ignore sessionStorage access errors
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: standard error message formatting
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Extract readable error message from API response
    let message = 'An unexpected error occurred. Please try again.';
    if (error.response && error.response.data && error.response.data.message) {
      message = error.response.data.message;
    } else if (error.message) {
      message = error.message;
    }

    const status = error.response ? error.response.status : null;
    const url = error.config ? error.config.url : '';
    const isAuthMe = url && (url === '/auth/me' || url.endsWith('/auth/me'));

    // Auto handle 401/403 unauthorized on protected admin paths
    // Do NOT trigger hard window.location.href navigation for /auth/me checks,
    // because AuthContext.checkAuth handles its own state and React Router handles redirection cleanly.
    if ((status === 401 || status === 403) && !isAuthMe) {
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        try {
          sessionStorage.removeItem('jt_admin_token');
          sessionStorage.removeItem('jt_admin_user');
          localStorage.removeItem('jt_admin_token');
          localStorage.removeItem('jt_admin_user');
        } catch (e) {
          // ignore storage errors
        }
        window.location.href = '/admin/login?session_expired=1';
      }
    }

    const enhancedError = new Error(message);
    enhancedError.status = status || 500;
    enhancedError.data = error.response ? error.response.data : null;
    return Promise.reject(enhancedError);
  }
);

export default api;
