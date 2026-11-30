import React from 'react';
import { ShieldCheck, Award, HeartHandshake, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AboutPage() {
  return (
    <div className="bg-slate-50/60 min-h-screen pb-16">
      {/* Dark Navy Header Banner */}
      <div className="bg-[#0B1B2B] text-white pt-10 pb-12 sm:pt-14 sm:pb-16 px-4 text-center border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
            <span>ABOUT JALARAM TRAVELERS</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white mb-2.5">
            Your Trusted Travel Partner
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-normal max-w-xl mx-auto">
            Delivering safe, comfortable, and reliable road travel solutions across Gujarat and Western India with honesty, punctuality, and excellence.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Story Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-black tracking-widest text-[#D97706] uppercase block">
              OUR HERITAGE &amp; MISSION
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              A Decade of Dedicated Passenger Service
            </h2>
            <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
              Founded with the vision to make intercity road travel transparent and stress-free, <strong>Jalaram Travelers</strong> has evolved into one of Gujarat's most respected car rental and taxi booking platforms.
            </p>
            <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
              Unlike aggregators with unpredictable surge pricing, we operate with transparent per-kilometer billing, sanitized fleet vehicles, and verified professional drivers who know regional highways inside and out.
            </p>
            
            <div className="grid grid-cols-2 gap-4 pt-3">
              <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm">
                <h4 className="text-2xl sm:text-3xl font-black text-[#D97706]">10,000+</h4>
                <p className="text-xs text-slate-500 font-semibold mt-1">Successful Trips Completed</p>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm">
                <h4 className="text-2xl sm:text-3xl font-black text-[#D97706]">99.8%</h4>
                <p className="text-xs text-slate-500 font-semibold mt-1">On-Time Pickup Rate</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl overflow-hidden shadow-xl border border-slate-200 bg-white">
              <img
                src="https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=800&auto=format&fit=crop&q=80"
                alt="Jalaram Travelers Fleet on Highway"
                className="w-full h-80 sm:h-96 object-cover"
              />
            </div>
          </div>
        </div>

        {/* Pillars of Quality */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200/90 shadow-sm">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Our Core Principles</h3>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">The standards that guide every driver, vehicle, and trip at Jalaram Travelers.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#D97706] flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">Uncompromised Safety</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Routine vehicle health inspections, GPS tracking, and defensive driving background checks for every driver on our roster.
              </p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#D97706] flex items-center justify-center font-bold">
                <Award className="w-5 h-5 stroke-[2.5]" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">Fair &amp; Honest Rates</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Clear per-KM rates calculated with transparent odometer reading. What you see is what you pay, with zero surprise hidden charges.
              </p>
            </div>

            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#D97706] flex items-center justify-center font-bold">
                <HeartHandshake className="w-5 h-5 stroke-[2.5]" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">Hospitality First</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Courteous, polite, and accommodating chauffeurs dedicated to making family, business, and pilgrim journeys comfortable.
              </p>
            </div>
          </div>
        </div>

        {/* CTA Box */}
        <div className="bg-[#0B1B2B] text-white rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-xl sm:text-2xl font-black">Plan Your Next Trip With Us</h3>
            <p className="text-slate-300 text-xs sm:text-sm mt-1">Book your outstation cab online in just 2 minutes.</p>
          </div>
          <Link
            to="/book"
            className="px-6 py-3.5 bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2 flex-shrink-0"
          >
            <span>Book Ride Now</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
