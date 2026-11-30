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

module.exports = {
  toDateString,
  addDays,
  getEffectiveDateRange,
  doDateRangesOverlap
};
