import React, { useState, useEffect } from 'react';
import { Search, Filter, AlertCircle, RefreshCw, Car as CarIcon, Calendar } from 'lucide-react';
import CarCard from '../../components/customer/CarCard';
import { CardSkeleton, EmptyState } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';

export default function CarsPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeats, setSelectedSeats] = useState('all');
  const [selectedDate, setSelectedDate] = useState('');

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        available_only: 'true'
      };
      if (selectedDate) {
        params.date = selectedDate;
      }

      const res = await api.get('/categories', { params });
      if (res.data && res.data.success) {
        setCategories(res.data.data.categories || []);
      }
    } catch (err) {
      console.error('Failed to load vehicle categories:', err);
      setError(err.message || 'Failed to load vehicles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, [selectedDate]);

  // Filter categories based on search and seating capacity
  const filteredCategories = categories.filter((cat) => {
    const matchesSearch =
      (cat.category_name && cat.category_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.brand && cat.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.model && cat.model.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.variant && cat.variant.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesSeats =
      selectedSeats === 'all' ||
      (selectedSeats === '4' && cat.seats === 4) ||
      (selectedSeats === '6' && cat.seats === 6) ||
      (selectedSeats === '7' && cat.seats >= 7);

    return matchesSearch && matchesSeats;
  });

  return (
    <div className="bg-slate-50/60 min-h-screen pb-16">
      {/* Dark Navy Page Banner */}
      <div className="bg-[#0B1B2B] text-white pt-10 pb-12 sm:pt-14 sm:pb-16 px-4 text-center border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
            <span>OUR CARS</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white mb-2.5">
            Choose Your Rental Taxi
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-normal max-w-xl mx-auto">
            Explore our sedans, spacious MPVs, and luxury SUVs. Transparent per-KM pricing with instant online booking.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8">
        {/* Search, Date & Filter Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm mb-10 flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto flex-1">
            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Search category, brand, model..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all font-medium"
              />
            </div>

            {/* Travel Date Filter for Live Availability Check */}
            <div className="relative w-full sm:w-56">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="date"
                value={selectedDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setSelectedDate(e.target.value)}
                title="Select travel date to check vehicle category availability"
                className="w-full pl-10 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all font-medium text-slate-700"
              />
            </div>
          </div>

          {/* Seat Capacity Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" /> Capacity:
            </span>
            {['all', '4', '6', '7'].map((seatOpt) => (
              <button
                key={seatOpt}
                onClick={() => setSelectedSeats(seatOpt)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedSeats === seatOpt
                    ? 'bg-[#D97706] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {seatOpt === 'all' ? 'All Sizes' : `${seatOpt}+ Seats`}
              </button>
            ))}
            {selectedDate && (
              <button
                onClick={() => setSelectedDate('')}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"
              >
                Clear Date
              </button>
            )}
            <button
              onClick={fetchCategories}
              title="Refresh vehicle list"
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors ml-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Fleet Grid */}
        {loading ? (
          <CardSkeleton count={6} />
        ) : error ? (
          <div className="p-8 text-center bg-white rounded-3xl border border-rose-200 text-rose-700">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-500" />
            <p className="font-semibold">{error}</p>
            <button
              onClick={fetchCategories}
              className="mt-4 px-4 py-2 bg-[#D97706] hover:bg-[#B45309] text-white rounded-xl text-xs font-bold transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : filteredCategories.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredCategories.map((cat) => (
              <CarCard key={cat.category_id} taxi={cat} selectedDate={selectedDate} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={CarIcon}
            title={categories.length === 0 ? "No vehicle categories found" : "No matching vehicle categories found"}
            description={
              categories.length === 0
                ? "Please check back shortly or call our 24/7 desk at +91 91733 56500."
                : "Try adjusting your search keywords, travel dates or seat filters."
            }
            actionText={categories.length === 0 ? "Call 24/7 Desk" : "Clear Filters"}
            onAction={() => {
              if (categories.length === 0) {
                window.location.href = 'tel:+919173356500';
              } else {
                setSearchTerm('');
                setSelectedSeats('all');
                setSelectedDate('');
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
