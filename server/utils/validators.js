/**
 * Validation utilities for Jalaram Travelers backend
 */

/**
 * Validates Indian Mobile Number (10 digits, starts with 6, 7, 8, or 9)
 * Allows optional +91, 91 or 0 prefix
 */
function validatePhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
  // Format: 10 digits, starts with 6-9, or with 91/0 prefix
  const regex = /^(?:(?:\+|0{0,2})91(\s*[\-]\s*)?|[0]?)?[6789]\d{9}$/;
  return regex.test(cleaned);
}

/**
 * Normalizes phone number to standard 10-digit Indian number or E.164 without +
 */
function normalizePhone(phone) {
  if (!phone) return '';
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
  if (cleaned.length === 10) return cleaned;
  if (cleaned.length === 12 && cleaned.startsWith('91')) return cleaned.slice(2);
  if (cleaned.length === 11 && cleaned.startsWith('0')) return cleaned.slice(1);
  return cleaned;
}

/**
 * Validates that booking date is today or in the future (YYYY-MM-DD)
 */
function validateBookingDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  
  // Enforce strict YYYY-MM-DD format with 4-digit year
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;

  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  if (year < 2024 || year > 2099) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;

  const bookingDate = new Date(year, month - 1, day);
  if (isNaN(bookingDate.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return bookingDate >= today;
}

/**
 * Validates positive number of passengers
 */
function validatePassengers(passengers) {
  const num = parseInt(passengers, 10);
  return !isNaN(num) && num >= 1 && num <= 50;
}

/**
 * Validates positive distance in KM
 */
function validateDistance(distance) {
  const num = parseFloat(distance);
  return !isNaN(num) && num > 0 && num <= 10000;
}

/**
 * Normalizes time string to standard MySQL TIME format HH:MM:SS
 * Accepts "09:00 AM", "9:30 PM", "14:30", "09:00:00"
 */
function formatTo24HourTime(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return '09:00:00';
  const trimmed = timeStr.trim();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = match12[2];
    const seconds = match12[3] || '00';
    const ampm = match12[4].toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${minutes}:${seconds}`;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (match24) {
    const hours = String(parseInt(match24[1], 10)).padStart(2, '0');
    const minutes = match24[2];
    const seconds = match24[3] || '00';
    return `${hours}:${minutes}:${seconds}`;
  }
  return trimmed;
}

/**
 * Validates that pickup date + time is in the future
 */
function validateFutureDateTime(dateStr, timeStr) {
  if (!validateBookingDate(dateStr)) return false;
  const normalizedTime = formatTo24HourTime(timeStr || '00:00:00');
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute, second] = normalizedTime.split(':').map(Number);
  const dt = new Date(year, month - 1, day, hour || 0, minute || 0, second || 0);
  if (isNaN(dt.getTime())) return false;
  return dt.getTime() > Date.now();
}

/**
 * Validates that return date + time is strictly after pickup date + time
 */
function validateReturnDateTime(pickupDate, pickupTime, returnDate, returnTime) {
  if (!pickupDate || !returnDate) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) return false;

  const pTime = formatTo24HourTime(pickupTime || '09:00:00');
  const rTime = formatTo24HourTime(returnTime || '18:00:00');

  const [pY, pM, pD] = pickupDate.split('-').map(Number);
  const [pH, pMin, pS] = pTime.split(':').map(Number);
  const pickupDt = new Date(pY, pM - 1, pD, pH || 0, pMin || 0, pS || 0);

  const [rY, rM, rD] = returnDate.split('-').map(Number);
  const [rH, rMin, rS] = rTime.split(':').map(Number);
  const returnDt = new Date(rY, rM - 1, rD, rH || 0, rMin || 0, rS || 0);

  if (isNaN(pickupDt.getTime()) || isNaN(returnDt.getTime())) return false;
  return returnDt.getTime() > pickupDt.getTime();
}

module.exports = {
  validatePhone,
  normalizePhone,
  validateBookingDate,
  validateFutureDateTime,
  validateReturnDateTime,
  validatePassengers,
  validateDistance,
  formatTo24HourTime
};

