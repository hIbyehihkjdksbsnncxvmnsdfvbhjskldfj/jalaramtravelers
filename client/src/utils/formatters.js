/**
 * Data formatters and helper functions for Jalaram Travelers UI
 */

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  }).format(num);
}

/**
 * Formats a vehicle rate to "₹12.00/km", "₹25.00/km", etc.
 * Returns null if rate is invalid or missing.
 */
export function formatRatePerKm(rate) {
  if (rate === null || rate === undefined || rate === '' || isNaN(Number(rate))) {
    return null;
  }
  const num = Number(rate);
  if (num <= 0) return null;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num) + '/km';
}

export function formatDate(dateString) {
  if (!dateString) return 'N/A';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
}

export function formatTime(timeString) {
  if (!timeString) return 'N/A';
  try {
    // If it's a 24hr string like "14:30:00" or "14:30"
    const parts = timeString.split(':');
    if (parts.length >= 2) {
      let hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12; // the hour '0' should be '12'
      return `${hours.toString().padStart(2, '0')}:${minutes} ${ampm}`;
    }
    return timeString;
  } catch {
    return timeString;
  }
}

export function formatPhone(phone) {
  if (!phone) return 'N/A';
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return phone;
}

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim();
const BACKEND_ORIGIN = /^https?:\/\//i.test(API_BASE_URL)
  ? API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '')
  : '';

export function getImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('data:')) {
    return imagePath;
  }
  let normalizedPath;
  if (imagePath.startsWith('/uploads/')) {
    normalizedPath = imagePath;
  } else if (imagePath.startsWith('uploads/')) {
    normalizedPath = `/${imagePath}`;
  } else {
    normalizedPath = `/uploads/${imagePath}`;
  }
  return BACKEND_ORIGIN ? `${BACKEND_ORIGIN}${normalizedPath}` : normalizedPath;
}

/**
 * Returns an array of photo objects with { url, tag } for car carousel
 * Clean images without labels
 */
export function getCarGallery(taxi) {
  if (!taxi) return [];

  const photos = [];
  const mainImage = getImageUrl(taxi.image);
  let hasCustomGallery = false;

  // 1. Check if taxi has gallery JSON or string stored
  if (taxi.gallery) {
    try {
      const parsed = typeof taxi.gallery === 'string' ? JSON.parse(taxi.gallery) : taxi.gallery;
      if (Array.isArray(parsed) && parsed.length > 0) {
        hasCustomGallery = true;
        parsed.forEach((item) => {
          if (typeof item === 'string') {
            const url = getImageUrl(item);
            if (url) photos.push({ url, tag: '' });
          } else if (item && item.url) {
            const url = getImageUrl(item.url);
            if (url) photos.push({ url, tag: '' });
          }
        });
      }
    } catch {
      // If comma-separated strings
      if (typeof taxi.gallery === 'string' && taxi.gallery.includes(',')) {
        hasCustomGallery = true;
        taxi.gallery.split(',').forEach((u) => {
          const trimmed = u.trim();
          if (trimmed) {
            const url = getImageUrl(trimmed);
            if (url) photos.push({ url, tag: '' });
          }
        });
      }
    }
  }

  // If main image exists and wasn't added yet, add as first item
  if (mainImage && !photos.some((p) => p.url === mainImage)) {
    photos.unshift({
      url: mainImage,
      tag: ''
    });
  }

  // Curated matching interior & condition photos based on car model if only 1 photo exists and no gallery was uploaded
  const modelName = `${taxi.brand || ''} ${taxi.model || ''} ${taxi.taxi_name || ''}`.toLowerCase();

  if (!hasCustomGallery && photos.length < 3) {
    if (modelName.includes('dzire') || modelName.includes('aura') || modelName.includes('sedan') || taxi.seats <= 5) {
      const fallbackUrls = [
        'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800&auto=format&fit=crop&q=80'
      ];
      fallbackUrls.forEach((url) => {
        if (!photos.some((p) => p.url === url)) {
          photos.push({ url, tag: '' });
        }
      });
    } else if (modelName.includes('innova') || modelName.includes('crysta') || modelName.includes('xuv') || modelName.includes('ertiga') || taxi.seats >= 6) {
      const fallbackUrls = [
        'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1563720223185-11003d516935?w=800&auto=format&fit=crop&q=80'
      ];
      fallbackUrls.forEach((url) => {
        if (!photos.some((p) => p.url === url)) {
          photos.push({ url, tag: '' });
        }
      });
    } else {
      const fallbackUrls = [
        'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&auto=format&fit=crop&q=80'
      ];
      fallbackUrls.forEach((url) => {
        if (!photos.some((p) => p.url === url)) {
          photos.push({ url, tag: '' });
        }
      });
    }
  }

  // Fallback if no images at all
  if (photos.length === 0) {
    photos.push({
      url: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=800&auto=format&fit=crop&q=60',
      tag: ''
    });
  }

  return photos;
}

