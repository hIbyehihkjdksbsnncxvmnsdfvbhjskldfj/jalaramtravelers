import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ArrowRight, Car, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getCarGallery } from '../../utils/formatters';

export default function CarCard({ taxi, selectedDate }) {
  // Support category object or taxi object
  const category = taxi;
  const photos = getCarGallery(category);
  const [currentIdx, setCurrentIdx] = useState(0);

  const activePhoto = photos[currentIdx] || {
    url: ''
  };

  const isAvailable = category.is_available_for_dates !== false;

  const handleNextPhoto = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (photos.length > 1) {
      setCurrentIdx((prev) => (prev + 1) % photos.length);
    }
  };

  const handlePrevPhoto = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (photos.length > 1) {
      setCurrentIdx((prev) => (prev - 1 + photos.length) % photos.length);
    }
  };

  // Subtitle customizer for high-end look
  const getSubSpec = () => {
    const name = (category.category_name || category.taxi_name || '').toLowerCase();
    if (name.includes('xuv')) return 'XUV700 AX7 Luxury Edition';
    if (name.includes('innova')) return 'Innova Crysta 2.4 VX Captain Seats';
    if (name.includes('dzire')) return 'Maruti Dzire ZXi Sedan';
    if (name.includes('ertiga')) return 'Ertiga ZXi Hybrid Captain Seats';
    if (name.includes('aura')) return 'Hyundai Aura SX Prime Sedan';
    if (category.variant) return `${category.model} ${category.variant}`;
    return `${category.model || 'Standard Edition'}`;
  };

  const bookingTargetUrl = `/book?category_id=${category.category_id || category.taxi_id}${
    selectedDate ? `&date=${selectedDate}` : ''
  }`;

  return (
    <div className={`group bg-white rounded-3xl border ${isAvailable ? 'border-slate-200/80 hover:border-slate-300' : 'border-rose-200/90 bg-rose-50/10'} shadow-sm hover:shadow-xl transition-all duration-300 p-3 sm:p-3.5 flex flex-col justify-between`}>
      <div>
        {/* Top Dark Vehicle Preview Container */}
        <div
          onClick={photos.length > 1 ? handleNextPhoto : undefined}
          className={`relative h-48 sm:h-52 rounded-2xl bg-[#0F1D2F] overflow-hidden flex items-center justify-center p-3 select-none ${photos.length > 1 ? 'cursor-pointer' : ''}`}
        >
          {/* Subtle background ambient radial light */}
          <div className="absolute inset-0 bg-radial from-slate-700/20 via-transparent to-transparent pointer-events-none" />

          {/* Vehicle Visual: Clean Photo without registration number */}
          {activePhoto.url ? (
            <img
              src={activePhoto.url}
              alt={category.category_name || category.taxi_name}
              className="w-full h-full object-contain filter drop-shadow-2xl transition-transform duration-500 group-hover:scale-105"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.nextElementSibling.style.display = 'flex';
              }}
            />
          ) : null}

          {/* Sleek Fallback Vehicle Silhouette Graphic */}
          <div
            className={`w-full h-full flex flex-col items-center justify-center text-slate-500 ${
              activePhoto.url ? 'hidden' : 'flex'
            }`}
          >
            <div className="w-20 h-20 rounded-2xl bg-slate-800/60 border border-slate-700 flex items-center justify-center text-amber-400/80 shadow-inner group-hover:scale-105 transition-transform">
              <Car className="w-11 h-11 stroke-[1.5]" />
            </div>
            <span className="text-[11px] font-bold text-slate-300 mt-2 tracking-wider">
              {category.brand} {category.model}
            </span>
          </div>

          {/* Carousel Next/Prev Controls if multiple photos exist */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevPhoto}
                aria-label="Previous photo"
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-10 hover:scale-110 active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextPhoto}
                aria-label="Next photo"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-10 hover:scale-110 active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Card Body Details */}
        <div className="pt-4 px-2 pb-1">
          {/* Brand & Seats Row */}
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              {category.brand || 'PREMIUM'}
            </span>
            <div className="flex items-center gap-1 font-bold text-slate-600 text-xs">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>{category.seats} Seats</span>
            </div>
          </div>

          {/* Vehicle / Category Name */}
          <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight line-clamp-1">
            {category.category_name || category.taxi_name}
          </h3>

          {/* Subtitle / Model Edition */}
          <p className="text-xs text-slate-500 font-medium mb-3 mt-0.5 line-clamp-1">
            {getSubSpec()}
          </p>

          {/* Unavailability Notice if all physical vehicles are booked for selected dates */}
          {!isAvailable && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>Currently unavailable for selected dates</span>
            </div>
          )}

          {/* Amenities Pill Container */}
          <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 flex items-center gap-4 text-xs font-semibold text-slate-600 mb-3">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>AC &amp; Clean Cabin</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
              <span>GPS Live Tracking</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Pricing & CTA Row */}
      <div className="px-2 pt-2 pb-1 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <span className="text-[9px] uppercase font-extrabold tracking-wider text-slate-400 block">
            PER KM RATE
          </span>
          <div className="flex items-baseline gap-0.5">
            <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              ₹{Number(category.price_per_km).toFixed(2)}
            </span>
            <span className="text-xs font-semibold text-slate-500">/KM</span>
          </div>
          <span className="text-[10px] text-amber-700 font-bold block">
            + ₹300/day driver cost
          </span>
        </div>

        {isAvailable ? (
          <Link
            to={bookingTargetUrl}
            className="inline-flex items-center justify-center gap-1 px-4 sm:px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-xs sm:text-sm shadow-sm hover:shadow-md transition-all active:scale-95 flex-shrink-0"
          >
            <span>Book Now</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </Link>
        ) : (
          <div className="flex flex-col items-end">
            <span className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 font-extrabold text-xs cursor-not-allowed">
              Unavailable
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
