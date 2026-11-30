import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertCircle, Check } from 'lucide-react';
import HeroSection from '../../components/customer/HeroSection';
import WhyChooseUs from '../../components/customer/WhyChooseUs';
import ServicesSection from '../../components/customer/ServicesSection';
import CarCard from '../../components/customer/CarCard';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchActiveCategories() {
      try {
        setLoading(true);
        setError(null);
        // Fetch only Active vehicle categories matching Our Cars page logic
        const res = await api.get('/categories', {
          params: { available_only: 'true' }
        });
        if (res.data && res.data.success) {
          setCategories(res.data.data.categories || []);
        }
      } catch (err) {
        console.error('Failed to load active vehicle categories:', err);
        setError(err.message || 'Failed to load vehicles');
      } finally {
        setLoading(false);
      }
    }
    fetchActiveCategories();
  }, []);

  return (
    <div className="space-y-0">
      {/* 1. Hero Section matching Screenshot 1 */}
      <HeroSection />

      {/* 2. Featured Fleet Section (Active Categories) */}
      <section className="py-14 sm:py-20 bg-slate-50/70 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
            <div>
              <span className="text-xs font-black tracking-widest text-[#D97706] uppercase block mb-1">
                OUR CARS
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                Top Rated Rental Taxis Ready for Travel
              </h2>
            </div>
            <Link
              to="/cars"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors self-start sm:self-auto"
            >
              <span>View Our Cars</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Active Categories Grid */}
          {loading ? (
            <CardSkeleton count={3} />
          ) : error ? (
            <div className="p-8 text-center bg-white rounded-3xl border border-rose-200 text-rose-700">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-500" />
              <p className="font-semibold">{error}</p>
            </div>
          ) : categories.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {categories.map((category) => (
                <CarCard key={category.category_id} taxi={category} />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-500">
              <p className="text-base font-semibold">No active vehicles are currently listed. Please check back shortly.</p>
            </div>
          )}

          {/* Bottom Trust Row matching Screenshot 1 */}
          <div className="mt-12 sm:mt-16 pt-8 border-t border-slate-200/80 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-bold text-slate-600">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#D97706] stroke-[3] flex-shrink-0" />
              <span>100% On-Time Guarantee</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#D97706] stroke-[3] flex-shrink-0" />
              <span>24/7 Dedicated Customer Desk</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#D97706] stroke-[3] flex-shrink-0" />
              <span>₹0 Hidden Charges &amp; Transparent Billing</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#D97706] stroke-[3] flex-shrink-0" />
              <span>100% Verified Chauffeurs</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Why Choose Us Section */}
      <WhyChooseUs />

      {/* 4. Services Section */}
      <ServicesSection />

      {/* 5. Call to Action Banner in Brand Amber/Dark Navy */}
      <section className="bg-[#0B1B2B] text-white py-16 px-4 border-t border-slate-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
          <div className="space-y-2">
            <span className="text-xs uppercase font-extrabold tracking-widest text-amber-400">
              Reliable Gujarat &amp; Intercity Travel
            </span>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight">
              Ready for your next memorable journey?
            </h3>
            <p className="text-slate-300 font-normal text-sm sm:text-base">
              Call our 24x7 helpdesk or book your taxi online in just 2 minutes!
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/book"
              className="px-7 py-3.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-sm shadow-md transition-all active:scale-95"
            >
              Book Taxi Now
            </Link>
            <a
              href="tel:+919173356500"
              className="px-6 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-sm shadow-md transition-all border border-slate-700"
            >
              Call +91 91733 56500
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
