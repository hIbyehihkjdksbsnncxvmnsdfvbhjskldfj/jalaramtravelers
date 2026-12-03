import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

// Layouts
import MainLayout from './layouts/MainLayout';
import AdminLayout from './layouts/AdminLayout';

// Customer Pages
import HomePage from './pages/customer/HomePage';
import AboutPage from './pages/customer/AboutPage';
import CarsPage from './pages/customer/CarsPage';
import TariffPage from './pages/customer/TariffPage';
import BookingPage from './pages/customer/BookingPage';
import BookingSuccessPage from './pages/customer/BookingSuccessPage';
import ContactPage from './pages/customer/ContactPage';

// Admin Pages
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminCarsPage from './pages/admin/AdminCarsPage';
import AdminDriversPage from './pages/admin/AdminDriversPage';
import AdminContactPage from './pages/admin/AdminContactPage';
import AdminProfilePage from './pages/admin/AdminProfilePage';
import AdminAvailabilityPage from './pages/admin/AdminAvailabilityPage';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Customer Public Website Routes */}
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/cars" element={<CarsPage />} />
              <Route path="/tariff" element={<TariffPage />} />
              <Route path="/tariffs" element={<Navigate to="/tariff" replace />} />
              <Route path="/tariff-rates" element={<Navigate to="/tariff" replace />} />
              <Route path="/cab-rates" element={<Navigate to="/tariff" replace />} />
              <Route path="/book" element={<BookingPage />} />
              <Route path="/booking-success" element={<BookingSuccessPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Route>

            {/* Admin Authentication Route */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Protected Admin Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route path="availability" element={<AdminAvailabilityPage />} />
              <Route path="cars" element={<AdminCarsPage />} />
              <Route path="drivers" element={<AdminDriversPage />} />
              <Route path="contact" element={<AdminContactPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
            </Route>

            {/* Fallback 404 Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
