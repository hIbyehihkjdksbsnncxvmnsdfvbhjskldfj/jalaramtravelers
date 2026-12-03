import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Car,
  User,
  Phone,
  Calendar,
  Clock,
  MapPin,
  Users,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Info,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getCarGallery } from '../../utils/formatters';

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { error: toastError, success: toastSuccess } = useToast();

  const preselectedCategoryId = searchParams.get('category_id');
  const preselectedTaxiId = searchParams.get('taxi_id');
  const urlPickup = searchParams.get('pickup');
  const urlDrop = searchParams.get('drop');
  const urlTripType = searchParams.get('trip_type');
  const urlDate = searchParams.get('date');

  // Categories and selected category
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState(preselectedCategoryId || '');

  // Form State
  const [formData, setFormData] = useState({
    customer_name: '',
    phone: '',
    booking_date: urlDate || '',
    booking_time: '09:30',
    end_date: '',
    return_time: '18:00',
    pickup_location: urlPickup || '',
    drop_location: urlDrop || '',
    trip_type: urlTripType || 'Round Trip',
    passengers: 4,
    special_request: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Minimum booking date today (YYYY-MM-DD)
  const todayStr = useMemo(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }, []);

  // Fetch available vehicle categories
  useEffect(() => {
    let isMounted = true;
    async function loadCategories() {
      try {
        setLoadingCategories(true);
        setCategoriesError('');
        const params = { available_only: 'true' };
        if (formData.booking_date) {
          params.date = formData.booking_date;
          params.start_time = formData.booking_time;
          if (formData.trip_type === 'Round Trip') {
            if (formData.end_date) params.end_date = formData.end_date;
            if (formData.return_time) params.return_time = formData.return_time;
          }
        }
        if (preselectedTaxiId) {
          params.include_cars = 'true';
        }
        const res = await api.get('/categories', { params });
        if (!isMounted) return;
        if (res.data && res.data.success) {
          const list = Array.isArray(res.data?.data?.categories) ? res.data.data.categories : [];
          setCategories(list);

          // If preselected category is in list, select it
          if (preselectedCategoryId && list.some((c) => String(c.category_id) === String(preselectedCategoryId))) {
            setSelectedCategoryId(String(preselectedCategoryId));
          } else if (preselectedTaxiId) {
            // Find category containing preselected physical taxi_id, or matching category_id, or fallback to first
            const matched =
              list.find((c) => Array.isArray(c.cars) && c.cars.some((car) => String(car.taxi_id) === String(preselectedTaxiId))) ||
              list.find((c) => String(c.category_id) === String(preselectedTaxiId)) ||
              list[0];
            if (matched) setSelectedCategoryId(String(matched.category_id));
          } else if (!selectedCategoryId && list.length > 0) {
            // Preferred default
            const preferred = list.find((c) => (c.category_name || '').toLowerCase().includes('xuv')) || list[0];
            setSelectedCategoryId(String(preferred.category_id));
          }
        } else {
          setCategoriesError('Could not load vehicle categories. Please try again.');
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load categories:', err);
        const msg = err?.message || 'Failed to fetch vehicle categories. Please try again.';
        setCategoriesError(msg);
        toastError(msg);
      } finally {
        if (isMounted) setLoadingCategories(false);
      }
    }
    loadCategories();
    return () => {
      isMounted = false;
    };
  }, [
    preselectedCategoryId,
    preselectedTaxiId,
    formData.booking_date,
    formData.booking_time,
    formData.trip_type,
    formData.end_date,
    formData.return_time,
    retryCount
  ]);

  // Selected category object
  const selectedCategory = useMemo(() => {
    return categories.find((c) => String(c.category_id) === String(selectedCategoryId)) || null;
  }, [categories, selectedCategoryId]);

  // Maximum passenger capacity from the selected category
  const maxCapacity = useMemo(() => {
    if (selectedCategory && selectedCategory.seats) {
      const seats = parseInt(selectedCategory.seats, 10);
      return !isNaN(seats) && seats > 0 ? seats : 4;
    }
    return 4;
  }, [selectedCategory]);

  // Automatically reset/clamp passenger count if selected category capacity is less than current passengers
  useEffect(() => {
    if (selectedCategory && selectedCategory.seats) {
      const cap = parseInt(selectedCategory.seats, 10);
      if (!isNaN(cap) && cap > 0) {
        setFormData((prev) => {
          const currentPassengers = parseInt(prev.passengers, 10);
          if (isNaN(currentPassengers) || currentPassengers > cap) {
            return { ...prev, passengers: cap };
          }
          if (currentPassengers < 1) {
            return { ...prev, passengers: 1 };
          }
          return prev;
        });
        setFormErrors((prev) => {
          if (prev.passengers) {
            return { ...prev, passengers: null };
          }
          return prev;
        });
      }
    }
  }, [selectedCategory]);

  const selectedCategoryGallery = useMemo(() => {
    if (!selectedCategory) return [];
    return getCarGallery(selectedCategory);
  }, [selectedCategory]);

  const [bookingPhotoIdx, setBookingPhotoIdx] = useState(0);

  // Reset bookingPhotoIdx when selectedCategoryId changes
  useEffect(() => {
    setBookingPhotoIdx(0);
  }, [selectedCategoryId]);

  const currentPhoto = selectedCategoryGallery[bookingPhotoIdx] || selectedCategoryGallery[0] || {
    url: ''
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  // Client-side validation
  const validateForm = () => {
    const errors = {};

    if (!selectedCategoryId) {
      errors.taxi_id = 'Please select a vehicle category';
    }

    if (!formData.customer_name.trim()) {
      errors.customer_name = 'Full name is required';
    }

    const phoneClean = formData.phone.replace(/[\s\-\(\)\+]/g, '');
    const phoneRegex = /^(?:(?:\+|0{0,2})91(\s*[\-]\s*)?|[0]?)?[6789]\d{9}$/;
    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(phoneClean)) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number';
    }

    if (!formData.booking_date) {
      errors.booking_date = 'Pickup date is required';
    }

    if (!formData.booking_time) {
      errors.booking_time = 'Pickup time is required';
    }

    if (formData.booking_date && formData.booking_time) {
      const [pY, pM, pD] = formData.booking_date.split('-').map(Number);
      const [pH, pMin] = formData.booking_time.split(':').map(Number);
      const pickupDt = new Date(pY, pM - 1, pD, pH || 0, pMin || 0, 0);
      if (isNaN(pickupDt.getTime()) || pickupDt.getTime() <= Date.now()) {
        errors.booking_date = 'Pickup date and time must be in the future';
        errors.booking_time = 'Choose a future pickup time';
      }
    }

    if (formData.trip_type === 'Round Trip') {
      if (!formData.end_date) {
        errors.end_date = 'Return date is required for Round Trip';
      }
      if (!formData.return_time) {
        errors.return_time = 'Return time is required for Round Trip';
      }
      if (formData.booking_date && formData.booking_time && formData.end_date && formData.return_time) {
        const [pY, pM, pD] = formData.booking_date.split('-').map(Number);
        const [pH, pMin] = formData.booking_time.split(':').map(Number);
        const pickupDt = new Date(pY, pM - 1, pD, pH || 0, pMin || 0, 0);

        const [rY, rM, rD] = formData.end_date.split('-').map(Number);
        const [rH, rMin] = formData.return_time.split(':').map(Number);
        const returnDt = new Date(rY, rM - 1, rD, rH || 0, rMin || 0, 0);

        if (isNaN(returnDt.getTime()) || returnDt.getTime() <= pickupDt.getTime()) {
          errors.end_date = 'Return date & time must be after pickup date & time';
          errors.return_time = 'Must be after pickup time';
        }
      }
    }

    if (!formData.pickup_location.trim()) {
      errors.pickup_location = 'Pickup location is required';
    }

    if (!formData.drop_location.trim()) {
      errors.drop_location = 'Drop location is required';
    }

    const passengersNum = parseInt(formData.passengers, 10);
    if (isNaN(passengersNum) || passengersNum < 1) {
      errors.passengers = 'At least 1 passenger is required';
    } else if (selectedCategory && passengersNum > selectedCategory.seats) {
      errors.passengers = `Passenger count (${passengersNum}) exceeds vehicle seating capacity of ${selectedCategory.seats} seats for ${selectedCategory.category_name}.`;
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toastError('Please fill in the required fields correctly.');
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        category_id: parseInt(selectedCategoryId, 10),
        customer_name: formData.customer_name.trim(),
        phone: formData.phone.trim(),
        booking_date: formData.booking_date,
        booking_time: formData.booking_time.length === 5 ? `${formData.booking_time}:00` : formData.booking_time,
        ...(formData.trip_type === 'Round Trip' && formData.end_date
          ? {
              end_date: formData.end_date,
              return_time: formData.return_time.length === 5 ? `${formData.return_time}:00` : formData.return_time
            }
          : {}),
        pickup_location: formData.pickup_location.trim(),
        drop_location: formData.drop_location.trim(),
        trip_type: formData.trip_type,
        passengers: parseInt(formData.passengers, 10),
        special_request: formData.special_request ? formData.special_request.trim() : ''
      };

      const response = await api.post('/bookings', payload);

      if (response.data && response.data.success) {
        toastSuccess('Booking request created successfully!');
        const { booking, whatsappMessage, whatsappUrl } = response.data.data;

        navigate('/booking-success', {
          state: {
            booking,
            whatsappMessage,
            whatsappUrl
          }
        });
      }
    } catch (err) {
      console.error('Booking submission error:', err);
      toastError(err.message || 'Failed to submit booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Subtitle spec for right summary card
  const getSubSpecDetails = () => {
    if (!selectedCategory) return 'Luxury Travel Vehicle';
    const name = (selectedCategory.category_name || '').toLowerCase();
    if (name.includes('xuv')) return 'AX7 Luxury SUV • Automatic • Diesel';
    if (name.includes('innova')) return 'Innova Crysta 2.4 VX • Captain Seats • Diesel';
    if (name.includes('dzire')) return 'Maruti Dzire ZXi Sedan • Spacious Boot';
    if (name.includes('ertiga')) return 'Ertiga ZXi Hybrid • 6-Seater MPV';
    if (name.includes('aura')) return 'Hyundai Aura SX Prime Sedan • City & Highway';
    if (selectedCategory.variant) return `${selectedCategory.model} ${selectedCategory.variant}`;
    return `${selectedCategory.model || 'Standard Edition'}`;
  };

  return (
    <div className="bg-slate-50/60 min-h-screen pb-16">
      {/* 1. Compact Hero Header matching Screenshot 2 */}
      <div className="bg-[#0B1B2B] text-white pt-10 pb-12 sm:pt-12 sm:pb-14 px-4 text-center border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          {/* Pill Badge */}
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
            <span>INSTANT TAXI RESERVATION</span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white mb-2.5">
            Book Your Ride in 3 Easy Steps
          </h1>

          {/* Subtitle */}
          <p className="text-slate-300 text-xs sm:text-sm font-normal max-w-xl mx-auto">
            Quick 1-step reservation with transparent per-KM billing and verified drivers
          </p>
        </div>
      </div>

      {/* 2. Main 2-Column Grid Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left Column: Form Card (7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm">
            {/* Header: Yellow Badge + Title */}
            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
              <div className="w-8 h-8 rounded-full bg-amber-100 text-[#D97706] flex items-center justify-center font-bold flex-shrink-0">
                <Car className="w-4 h-4 stroke-[2.5]" />
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Trip &amp; Passenger Information
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
              {/* SELECT VEHICLE CATEGORY */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                  SELECT VEHICLE CATEGORY
                </label>
                {loadingCategories ? (
                  <div className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                ) : categoriesError ? (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-rose-700 font-semibold">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{categoriesError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRetryCount((c) => c + 1)}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors flex-shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                ) : categories.length === 0 ? (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs text-amber-800 font-semibold">
                    <Info className="w-4 h-4 flex-shrink-0" />
                    <span>No active vehicle categories are currently available for booking.</span>
                  </div>
                ) : (
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => {
                      const newCatId = e.target.value;
                      setSelectedCategoryId(newCatId);
                      const targetCat = categories.find((c) => String(c.category_id) === String(newCatId));
                      if (targetCat && targetCat.seats) {
                        const cap = parseInt(targetCat.seats, 10);
                        setFormData((prev) => {
                          const cur = parseInt(prev.passengers, 10);
                          if (isNaN(cur) || cur > cap) {
                            return { ...prev, passengers: cap };
                          }
                          return prev;
                        });
                      }
                      if (formErrors.taxi_id) setFormErrors((prev) => ({ ...prev, taxi_id: null }));
                      if (formErrors.passengers) setFormErrors((prev) => ({ ...prev, passengers: null }));
                    }}
                    className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all cursor-pointer ${formErrors.taxi_id ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                      }`}
                  >
                    {categories.map((c) => {
                      const isAvail = c.is_available_for_dates !== false;
                      return (
                        <option key={c.category_id} value={c.category_id} disabled={!isAvail}>
                          {c.category_name} ({c.seats || 4} Seats) • ₹{Number(c.price_per_km || 0).toFixed(2)}/KM {isAvail ? '' : '• [Unavailable on selected date]'}
                        </option>
                      );
                    })}
                  </select>
                )}
                {formErrors.taxi_id && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.taxi_id}</p>
                )}
              </div>

              {/* 1. JOURNEY DETAILS */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="text-xs font-black uppercase tracking-wider text-amber-700">
                  Journey Details
                </div>

                {/* JOURNEY TYPE */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    JOURNEY TYPE *
                  </label>
                  <select
                    name="trip_type"
                    value={formData.trip_type}
                    onChange={handleChange}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="One Way">One Way</option>
                    <option value="Round Trip">Round Trip</option>
                  </select>
                </div>

                {/* PICKUP & DROP LOCATIONS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      PICKUP LOCATION *
                    </label>
                    <input
                      type="text"
                      name="pickup_location"
                      placeholder="Airport, Hotel, or Specific Address"
                      value={formData.pickup_location}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${formErrors.pickup_location ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.pickup_location && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.pickup_location}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      DROP LOCATION *
                    </label>
                    <input
                      type="text"
                      name="drop_location"
                      placeholder="Airport, Hotel, or Specific Address"
                      value={formData.drop_location}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${formErrors.drop_location ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.drop_location && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.drop_location}</p>
                    )}
                  </div>
                </div>

                {/* PICKUP DATE & PICKUP TIME (2 Cols) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      PICKUP DATE *
                    </label>
                    <input
                      type="date"
                      name="booking_date"
                      min={todayStr}
                      value={formData.booking_date}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all cursor-pointer ${formErrors.booking_date ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.booking_date && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.booking_date}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      PICKUP TIME *
                    </label>
                    <input
                      type="time"
                      name="booking_time"
                      value={formData.booking_time}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all cursor-pointer ${formErrors.booking_time ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.booking_time && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.booking_time}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. RETURN DETAILS (Shown only for Round Trip) */}
              {formData.trip_type === 'Round Trip' && (
                <div className="space-y-4 pt-3 border-t border-slate-100">
                  <div className="text-xs font-black uppercase tracking-wider text-amber-700">
                    Return Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                        RETURN DATE *
                      </label>
                      <input
                        type="date"
                        name="end_date"
                        min={formData.booking_date || todayStr}
                        value={formData.end_date}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all cursor-pointer ${formErrors.end_date ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                          }`}
                      />
                      {formErrors.end_date && (
                        <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.end_date}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                        RETURN TIME *
                      </label>
                      <input
                        type="time"
                        name="return_time"
                        value={formData.return_time}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all cursor-pointer ${formErrors.return_time ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                          }`}
                      />
                      {formErrors.return_time && (
                        <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.return_time}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. CUSTOMER DETAILS */}
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <div className="text-xs font-black uppercase tracking-wider text-amber-700">
                  Customer Details
                </div>

                {/* CUSTOMER NAME & MOBILE NUMBER (2 Cols) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      CUSTOMER NAME *
                    </label>
                    <input
                      type="text"
                      name="customer_name"
                      placeholder="Enter your full name"
                      value={formData.customer_name}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${formErrors.customer_name ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.customer_name && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.customer_name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      MOBILE NUMBER (WHATSAPP) *
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      placeholder="Enter your mobile number"
                      maxLength={15}
                      value={formData.phone}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${formErrors.phone ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                        }`}
                    />
                    {formErrors.phone && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.phone}</p>
                    )}
                  </div>
                </div>

                {/* NUMBER OF PASSENGERS */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      NUMBER OF PASSENGERS *
                    </label>
                    {selectedCategory && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
                        Max {maxCapacity} Seats
                      </span>
                    )}
                  </div>
                  <select
                    name="passengers"
                    value={formData.passengers}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 bg-slate-50 border rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer ${
                      formErrors.passengers ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                    }`}
                  >
                    {Array.from({ length: maxCapacity }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        {num} Passenger{num > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                  {formErrors.passengers && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.passengers}</p>
                  )}
                </div>

                {/* ADDITIONAL REQUIREMENTS (Optional) */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    ADDITIONAL REQUIREMENTS (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    name="special_request"
                    placeholder="e.g. Carrier requested, child seat, early morning pickup"
                    value={formData.special_request}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Standard Driver Allowance Info Banner */}
              <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3.5 flex items-center justify-between text-xs text-amber-950 mt-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="font-bold">Driver Allowance / Bata:</span>
                  <span className="text-amber-800 text-[11px]">(Standard Outstation / Day)</span>
                </div>
                <span className="font-black text-sm text-[#B45309]">₹300 / Day</span>
              </div>

              {/* Confirm & Submit Booking Button */}
              <button
                type="submit"
                disabled={submitting || !selectedCategory}
                className="w-full py-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-black text-sm sm:text-base shadow-md shadow-amber-600/20 hover:shadow-amber-600/30 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4"
              >
                {submitting ? (
                  <>
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Submitting Booking...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm &amp; Submit Booking</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Column: Selected Category Card + Help Card (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* 1. SELECTED VEHICLE CATEGORY Card */}
            {selectedCategory ? (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    SELECTED VEHICLE CATEGORY
                  </span>
                </div>

                {/* Dark Vehicle Preview Box */}
                <div
                  onClick={selectedCategoryGallery.length > 1 ? () => setBookingPhotoIdx((prev) => (prev + 1) % selectedCategoryGallery.length) : undefined}
                  className={`relative h-44 rounded-2xl bg-[#0F1D2F] overflow-hidden flex items-center justify-center p-3 select-none ${selectedCategoryGallery.length > 1 ? 'cursor-pointer' : ''}`}
                >
                  {currentPhoto.url ? (
                    <img
                      src={currentPhoto.url}
                      alt={selectedCategory.category_name || 'Vehicle'}
                      className="w-full h-full object-contain filter drop-shadow-2xl"
                      onError={(e) => {
                        e.target.style.display = 'none';
                        if (e.target.nextElementSibling) {
                          e.target.nextElementSibling.style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}

                  <div
                    className={`w-full h-full flex flex-col items-center justify-center text-slate-500 ${currentPhoto.url ? 'hidden' : 'flex'
                      }`}
                  >
                    <div className="w-16 h-16 rounded-2xl bg-slate-800/60 border border-slate-700 flex items-center justify-center text-amber-400/80">
                      <Car className="w-9 h-9 stroke-[1.5]" />
                    </div>
                  </div>

                  {/* Carousel Next/Prev Controls if multiple photos exist */}
                  {selectedCategoryGallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setBookingPhotoIdx((prev) => (prev - 1 + selectedCategoryGallery.length) % selectedCategoryGallery.length);
                        }}
                        aria-label="Previous photo"
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:hover:opacity-100 transition-opacity z-10 hover:scale-110 active:scale-95"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setBookingPhotoIdx((prev) => (prev + 1) % selectedCategoryGallery.length);
                        }}
                        aria-label="Next photo"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:hover:opacity-100 transition-opacity z-10 hover:scale-110 active:scale-95"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                {/* Title & Specs Subtitle */}
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                    {selectedCategory.category_name}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {getSubSpecDetails()}
                  </p>
                </div>

                {/* Specifications List matching Screenshot 2 */}
                <div className="space-y-3 py-3 border-y border-slate-100 text-xs font-medium">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Base Fare Rate</span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-base font-black text-slate-900">
                        ₹{Number(selectedCategory.price_per_km || 0).toFixed(2)}
                      </span>
                      <span className="text-slate-500 text-[11px] font-semibold">/KM</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Driver Allowance / Cost</span>
                    <div className="flex items-baseline gap-1">
                      <span className="font-black text-slate-900 text-sm">
                        ₹300.00
                      </span>
                      <span className="text-slate-500 text-[11px] font-semibold">/Day</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Seating Capacity</span>
                    <span className="font-bold text-slate-900">
                      {selectedCategory.seats} Passengers + Driver
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Air Conditioning</span>
                    <span className="font-bold text-[#059669]">
                      100% Fully Air-Conditioned
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Safety &amp; Tracking</span>
                    <span className="font-bold text-slate-900">
                      GPS Live Tracking &amp; Sanitized
                    </span>
                  </div>
                </div>

                {/* Transparent Odometer Billing Notice Box */}
                <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <ShieldCheck className="w-4 h-4 text-slate-600" />
                    <span>Transparent Odometer Billing</span>
                  </div>
                  <p className="text-slate-500 text-[11px] leading-relaxed pl-5">
                    Exact start &amp; ending km recorded. Standard ₹300/day driver allowance. Toll &amp; parking extra.
                  </p>
                </div>
              </div>
            ) : loadingCategories ? (
              <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4 animate-pulse">
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-44 bg-slate-200 rounded-2xl" />
                <div className="h-6 w-48 bg-slate-200 rounded" />
                <div className="space-y-2">
                  <div className="h-4 bg-slate-100 rounded" />
                  <div className="h-4 bg-slate-100 rounded" />
                  <div className="h-4 bg-slate-100 rounded" />
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-slate-500">
                <Car className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold">
                  {categoriesError
                    ? 'Vehicle preview unavailable due to a loading error.'
                    : categories.length === 0
                      ? 'No active vehicle categories available right now.'
                      : 'Select a vehicle on the left to preview.'}
                </p>
              </div>
            )}

            {/* 2. Need Help or Custom Tour? Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Phone className="w-4 h-4 text-[#D97706]" />
                </div>
                <h4 className="font-black text-slate-900 text-sm sm:text-base tracking-tight">
                  Need Help or Custom Tour?
                </h4>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Contact our 24/7 customer desk for instant outstation packages or multiday tours
              </p>

              <div className="pt-1">
                <a
                  href="tel:+919173356500"
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200/90 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-2xs"
                >
                  <Phone className="w-3.5 h-3.5 text-slate-600" />
                  <span>Call +91 91733 56500 (WhatsApp)</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
