/**
 * Date utilities for Booking & Driver Availability Date Ranges
 * Prevents timezone-related date bugs by working with strict 'YYYY-MM-DD' strings.
 */

/**
 * Normalizes a date value (string, Date, or timestamp) to a 'YYYY-MM-DD' string
 * @param {string|Date} val
 * @returns {string|null}
 */
function toDateString(val) {
  if (!val) return null;
  if (typeof val === 'string') {
    // If ISO string like '2026-10-20' or '2026-10-20T...'
    const match = val.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  if (val instanceof Date) {
    const year = val.getFullYear();
    const month = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(val).substring(0, 10);
}

/**
 * Adds N days to a 'YYYY-MM-DD' string and returns new 'YYYY-MM-DD'
 * @param {string} dateStr 'YYYY-MM-DD'
 * @param {number} days
 * @returns {string}
 */
function addDays(dateStr, days = 1) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates effective [startDate, endDate] for a booking or requested range.
 * If endDate is missing, null, or <= startDate, endDate defaults to startDate + 1 day
 * (treating endDate as checkout/end boundary so back-to-back trips can be accommodated).
 * 
 * @param {string|Date} startDateInput
 * @param {string|Date} endDateInput
 * @returns {{ startDate: string, endDate: string }}
 */
function getEffectiveDateRange(startDateInput, endDateInput) {
  const startDate = toDateString(startDateInput);
  if (!startDate) {
    return { startDate: null, endDate: null };
  }

  let endDate = toDateString(endDateInput);
  if (!endDate || endDate <= startDate) {
    endDate = addDays(startDate, 1);
  }

  return { startDate, endDate };
}

/**
 * Required Date Overlap Condition:
 * existing_booking_start < requested_booking_end
 * AND
 * existing_booking_end > requested_booking_start
 * 
 * @param {string} existingStart
 * @param {string} existingEnd
 * @param {string} requestedStart
 * @param {string} requestedEnd
 * @returns {boolean} True if overlapping (unavailable), False if available
 */
function doDateRangesOverlap(existingStart, existingEnd, requestedStart, requestedEnd) {
  return (existingStart < requestedEnd) && (existingEnd > requestedStart);
}

const { formatTo24HourTime } = require('./validators');

/**
 * Formats a Date object as 'YYYY-MM-DD HH:MM:SS' in local time
 */
function formatSqlDateTime(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  const hours = String(dateObj.getHours()).padStart(2, '0');
  const minutes = String(dateObj.getMinutes()).padStart(2, '0');
  const seconds = String(dateObj.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * Calculates effective [startDateTime, endDateTime] strings ('YYYY-MM-DD HH:MM:SS')
 * for date-and-time-aware availability checks.
 *
 * - If endDate is provided (Round Trip or explicit range):
 *   - Uses endTime if provided, otherwise '23:59:59' when endDate > startDate or +4h on same day.
 * - If endDate is not provided (One Way):
 *   - Uses endTime on startDate if provided and > startTime, otherwise startDateTime + 4 hours.
 */
function getEffectiveDateTimeRange(startDateInput, startTimeInput, endDateInput, endTimeInput) {
  const startDate = toDateString(startDateInput);
  if (!startDate) {
    return { startDateTime: null, endDateTime: null, startDate: null, endDate: null };
  }

  const startTime = formatTo24HourTime(startTimeInput || '09:00:00');
  const [sY, sM, sD] = startDate.split('-').map(Number);
  const [sH, sMin, sS] = startTime.split(':').map(Number);
  const startObj = new Date(sY, sM - 1, sD, sH || 0, sMin || 0, sS || 0);

  let endDate = toDateString(endDateInput);
  let endObj;

  if (endDate && endTimeInput) {
    const endTime = formatTo24HourTime(endTimeInput);
    const [eY, eM, eD] = endDate.split('-').map(Number);
    const [eH, eMin, eS] = endTime.split(':').map(Number);
    endObj = new Date(eY, eM - 1, eD, eH || 0, eMin || 0, eS || 0);
  } else if (endDate && endDate > startDate) {
    const [eY, eM, eD] = endDate.split('-').map(Number);
    endObj = new Date(eY, eM - 1, eD, 23, 59, 59);
  } else if (endTimeInput) {
    const endTime = formatTo24HourTime(endTimeInput);
    const [eH, eMin, eS] = endTime.split(':').map(Number);
    endObj = new Date(sY, sM - 1, sD, eH || 0, eMin || 0, eS || 0);
  }

  if (!endObj || isNaN(endObj.getTime()) || endObj.getTime() <= startObj.getTime()) {
    endObj = new Date(startObj.getTime() + 4 * 60 * 60 * 1000);
  }

  return {
    startDate,
    endDate: toDateString(endObj),
    startDateTime: formatSqlDateTime(startObj),
    endDateTime: formatSqlDateTime(endObj)
  };
}

/**
 * SQL expressions for booking start and end timestamps (compatible with MySQL 8 & TiDB).
 * Handles both modern bookings (with end_date / return_time) and legacy bookings (default 4h window).
 */
function getBookingDateTimeSql(alias = 'b') {
  const startExpr = `TIMESTAMP(${alias}.booking_date, COALESCE(${alias}.booking_time, '09:00:00'))`;
  const endExpr = `(CASE
    WHEN ${alias}.end_date IS NOT NULL AND ${alias}.return_time IS NOT NULL THEN TIMESTAMP(${alias}.end_date, ${alias}.return_time)
    WHEN ${alias}.end_date IS NOT NULL AND ${alias}.end_date > ${alias}.booking_date THEN TIMESTAMP(${alias}.end_date, '23:59:59')
    WHEN ${alias}.return_time IS NOT NULL AND ${alias}.return_time > COALESCE(${alias}.booking_time, '09:00:00') THEN TIMESTAMP(${alias}.booking_date, ${alias}.return_time)
    ELSE DATE_ADD(TIMESTAMP(${alias}.booking_date, COALESCE(${alias}.booking_time, '09:00:00')), INTERVAL 4 HOUR)
  END)`;
  return { startExpr, endExpr };
}

module.exports = {
  toDateString,
  addDays,
  getEffectiveDateRange,
  doDateRangesOverlap,
  formatSqlDateTime,
  getEffectiveDateTimeRange,
  getBookingDateTimeSql
};
