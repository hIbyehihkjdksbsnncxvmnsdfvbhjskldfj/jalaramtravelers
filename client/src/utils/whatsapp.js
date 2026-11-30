/**
 * Frontend WhatsApp message generators and helper utilities
 */

const DEFAULT_WHATSAPP_NUMBER = '919173356500';

export function generateBookingWhatsAppMessage(booking) {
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

*Taxi:* ${booking.taxi_name || 'N/A'}
*Vehicle Number:* ${booking.vehicle_number || 'To be assigned'}
*Driver Allowance:* ₹300/Day

*Special Request:* ${booking.special_request || 'None'}

*Status:* Pending`;
}

export function generateConfirmationWhatsAppMessage(booking) {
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
*Driver Phone:* ${booking.driver_phone || 'N/A'}

*Passengers:* ${booking.passengers || 1}
*Trip Type:* ${booking.trip_type || 'One Way'}

Your taxi booking has been confirmed.

Thank you for choosing Jalaram Travelers.`;
}

export function generateRejectionWhatsAppMessage(booking, reason) {
  const bookingId = booking.booking_id ? `JT${booking.booking_id}` : 'JT-REJECTED';
  const rejectionReason = reason || booking.rejection_reason || 'Vehicle or driver unavailable for requested time.';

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

Thank you for contacting Jalaram Travelers.`;
}

export function getWhatsAppClickUrl(phone, text) {
  let targetNumber = phone || DEFAULT_WHATSAPP_NUMBER;
  targetNumber = targetNumber.replace(/\D/g, '');
  if (targetNumber.length === 10) {
    targetNumber = '91' + targetNumber;
  }
  const encoded = encodeURIComponent(text);
  if (targetNumber) {
    return `https://wa.me/${targetNumber}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      // Fallback for older browsers or non-https
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      textArea.remove();
      return successful;
    }
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    return false;
  }
}
