/**
 * WhatsApp message generation and Click-to-Chat URL utilities
 */

/**
 * Generate formatted text for a newly submitted customer booking
 */
function generateBookingWhatsAppMessage(booking) {
  const bookingId = booking.booking_id ? `JT${booking.booking_id}` : 'JT-PENDING';

  return `*JALARAM TRAVELERS*
_Your Trusted Travel Partner_

*NEW TAXI BOOKING*

*Booking ID:* ${bookingId}
*Customer Name:* ${booking.customer_name || 'N/A'}
*Phone:* ${booking.phone || 'N/A'}

*Booking Date:* ${booking.booking_date || 'N/A'}
*Booking Time:* ${booking.booking_time || 'N/A'}

*Pickup:* ${booking.pickup_location || 'N/A'}
*Drop:* ${booking.drop_location || 'N/A'}

*Trip Type:* ${booking.trip_type || 'One Way'}
*Passengers:* ${booking.passengers || 1}

*Taxi:* ${booking.taxi_name || 'N/A'} (${booking.brand || ''} ${booking.model || ''})
*Vehicle Number:* ${booking.vehicle_number || 'Assigned on confirmation'}
*Driver Allowance:* ₹300/Day

*Special Request:* ${booking.special_request || 'None'}

*Status:* Pending

Thank you for booking with Jalaram Travelers! Our team will verify and confirm your ride shortly.`;
}

/**
 * Generate formatted text for a confirmed booking with driver assigned
 */
function generateConfirmationWhatsAppMessage(booking) {
  const bookingId = booking.booking_id ? `JT${booking.booking_id}` : 'JT-CONFIRMED';

  return `*JALARAM TRAVELERS*
_Your Trusted Travel Partner_

*BOOKING CONFIRMED* 🚖

*Booking ID:* ${bookingId}
*Customer Name:* ${booking.customer_name || 'N/A'}
*Customer Phone:* ${booking.phone || 'N/A'}

*Date:* ${booking.booking_date || 'N/A'}
*Time:* ${booking.booking_time || 'N/A'}

*Pickup:* ${booking.pickup_location || 'N/A'}
*Drop:* ${booking.drop_location || 'N/A'}

*Taxi:* ${booking.taxi_name || 'Assigned Taxi'}
*Vehicle Number:* ${booking.vehicle_number || 'N/A'}

*Driver:* ${booking.driver_name || 'Assigned Driver'}
*Driver Phone:* ${booking.driver_phone || booking.driverPhone || 'N/A'}

*Passengers:* ${booking.passengers || 1}
*Trip Type:* ${booking.trip_type || 'One Way'}

Your taxi booking has been confirmed.
Our professional driver will arrive on time at the pickup location.

Thank you for choosing Jalaram Travelers. Safe journey!`;
}

/**
 * Generate formatted text for a rejected booking with reason
 */
function generateRejectionWhatsAppMessage(booking, reason) {
  const bookingId = booking.booking_id ? `JT${booking.booking_id}` : 'JT-REJECTED';
  const rejectionReason = reason || booking.rejection_reason || 'Requested vehicle or driver currently unavailable for the chosen schedule.';

  return `*JALARAM TRAVELERS*
_Your Trusted Travel Partner_

*BOOKING REJECTED*

*Booking ID:* ${bookingId}
*Customer Name:* ${booking.customer_name || 'N/A'}

*Date:* ${booking.booking_date || 'N/A'}
*Time:* ${booking.booking_time || 'N/A'}

*Pickup:* ${booking.pickup_location || 'N/A'}
*Drop:* ${booking.drop_location || 'N/A'}

*Reason:*
${rejectionReason}

We apologize for the inconvenience.
Please contact our support for alternative vehicle arrangements.

Thank you for contacting Jalaram Travelers.`;
}

/**
 * Creates WhatsApp Click-to-Chat URL
 * Target number comes from parameter or WHATSAPP_NUMBER environment variable
 */
function getWhatsAppUrl(phone, messageText) {
  let targetNumber = phone || process.env.WHATSAPP_NUMBER || '';
  // Clean phone number (keep only digits)
  targetNumber = targetNumber.replace(/\D/g, '');
  if (targetNumber.length === 10) {
    targetNumber = '91' + targetNumber;
  }
  const encodedText = encodeURIComponent(messageText);
  if (targetNumber) {
    return `https://wa.me/${targetNumber}?text=${encodedText}`;
  }
  return `https://api.whatsapp.com/send?text=${encodedText}`;
}

module.exports = {
  generateBookingWhatsAppMessage,
  generateConfirmationWhatsAppMessage,
  generateRejectionWhatsAppMessage,
  getWhatsAppUrl
};
