import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight, ShieldCheck, Phone, Users, Car, AlertCircle } from 'lucide-react';
import { getImageUrl } from '../../utils/formatters';
import api from '../../services/api';

export default function TariffPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadActiveCategories() {
      try {
        setLoading(true);
        setError(null);
        // Fetch only Active vehicle categories matching Our Cars page logic
        const res = await api.get('/categories', { params: { available_only: 'true' } });
        if (res.data && res.data.success) {
          setCategories(res.data.data.categories || []);
        }
      } catch (err) {
        console.error('Failed to load vehicle categories for tariff:', err);
        setError(err.message || 'Failed to load cab rates');
      } finally {
        setLoading(false);
      }
    }
    loadActiveCategories();
  }, []);

  return (
    <div className="bg-slate-50/60 min-h-screen pb-16">
      {/* Hero Banner in Dark Navy */}
      <div className="bg-[#0B1B2B] text-white pt-10 pb-12 sm:pt-14 sm:pb-16 px-4 text-center border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
            <span>TRANSPARENT CAB RATES</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white mb-2.5">
            Transparent Cab Rates &amp; Pricing
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-normal max-w-xl mx-auto">
            Fixed per-kilometer pricing with zero surge pricing, verified chauffeurs, and clear trip billing.
          </p>
        </div>
      </div>

      {/* Main Tariff Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8">
        {/* Tariff Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mb-12">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white rounded-3xl p-6 border border-slate-200 animate-pulse h-96" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center bg-white rounded-3xl border border-rose-200 text-rose-700 mb-12">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-500" />
            <p className="font-semibold">{error}</p>
          </div>
        ) : categories.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mb-12">
            {categories.map((category) => (
              <div
                key={category.category_id}
                className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Category Image Preview */}
                  <div className="relative h-44 rounded-2xl bg-[#0F1D2F] overflow-hidden flex items-center justify-center p-3 mb-4 select-none">
                    {getImageUrl(category.image) ? (
                      <img
                        src={getImageUrl(category.image)}
                        alt={category.category_name}
                        className="w-full h-full object-contain filter drop-shadow-2xl transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.nextElementSibling.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <div className={`w-full h-full flex flex-col items-center justify-center text-slate-500 ${getImageUrl(category.image) ? 'hidden' : 'flex'}`}>
                      <div className="w-16 h-16 rounded-2xl bg-slate-800/60 border border-slate-700 flex items-center justify-center text-amber-400/80 shadow-inner group-hover:scale-105 transition-transform">
                        <Car className="w-9 h-9 stroke-[1.5]" />
                      </div>
                      <span className="text-[11px] font-bold text-slate-300 mt-2 tracking-wider">
                        {category.brand} {category.model}
                      </span>
                    </div>
                  </div>

                  {/* Header: Brand & Seats */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                      {category.brand || 'PREMIUM'}
                    </span>
                    <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {category.seats} Seats
                    </span>
                  </div>

                  {/* Category Name & Model/Variant */}
                  <h3 className="text-xl font-black text-slate-900 tracking-tight mb-0.5 line-clamp-1">
                    {category.category_name}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mb-4 line-clamp-1">
                    {category.model}{category.variant ? ` ${category.variant}` : ''}
                  </p>

                  {/* Pricing Box */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 mb-6">
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block mb-0.5">
                      BASE PER-KM RATE
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-black text-slate-900">
                        ₹{Number(category.price_per_km).toFixed(2)}
                      </span>
                      <span className="text-xs font-bold text-slate-500">/KM</span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-700 block mt-1.5">
                      + ₹300 / Day Driver Allowance
                    </span>
                  </div>

                  {/* Standard Amenities & Features */}
                  <ul className="space-y-2.5 text-xs text-slate-600 mb-6">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 stroke-[3] flex-shrink-0" />
                      <span>100% Fully Air-Conditioned Cabin</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 stroke-[3] flex-shrink-0" />
                      <span>Live GPS Vehicle Tracking</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 stroke-[3] flex-shrink-0" />
                      <span>Clean &amp; Sanitized After Every Trip</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 stroke-[3] flex-shrink-0" />
                      <span>Commercial Taxi Permit Across India</span>
                    </li>
                  </ul>
                </div>

                {/* Book Action Button */}
                <Link
                  to={`/book?category_id=${category.category_id}`}
                  className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-xs sm:text-sm text-center shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <span>Book This Vehicle</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 mb-12">
            <p className="text-base font-semibold">No active vehicle categories are currently available. Please check back shortly.</p>
          </div>
        )}

        {/* Transparent Billing Rules Box */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-[#D97706] flex items-center justify-center font-bold flex-shrink-0">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Standard Outstation Cab Rate Guidelines
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Fair, transparent billing principles with zero unexpected surprises
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600 leading-relaxed">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
              <h4 className="font-extrabold text-slate-900 text-sm">1. Minimum Daily Distance</h4>
              <p>
                For round-trip outstation journeys, a standard minimum of <strong>250 KM or 300 KM per calendar day</strong> applies (as calculated from garage-to-garage).
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
              <h4 className="font-extrabold text-slate-900 text-sm">2. Driver Daily Allowance</h4>
              <p>
                Driver allowance (Bata) is fixed at <strong>₹300 per day</strong> for all outstation and multi-day travel. Night driving charges (10:00 PM to 6:00 AM) are ₹200.
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
              <h4 className="font-extrabold text-slate-900 text-sm">3. Toll, Taxes &amp; Parking</h4>
              <p>
                National highway tolls, state border permits, and venue parking are charged strictly <strong>at actual receipts</strong> or Fastag logs.
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 text-xs">
            <span className="text-slate-500 font-medium">
              Have special questions regarding a custom pilgrimage tour or corporate contract?
            </span>
            <a
              href="tel:+919173356500"
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors flex items-center gap-2 flex-shrink-0"
            >
              <Phone className="w-3.5 h-3.5 text-amber-400" />
              <span>Talk to Pricing Specialist</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
