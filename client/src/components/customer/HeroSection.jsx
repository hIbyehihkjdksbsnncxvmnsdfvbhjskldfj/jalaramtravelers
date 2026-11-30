import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Phone } from 'lucide-react';

export default function HeroSection() {
  return (
    <div className="relative bg-[#0B1B2B] text-white pt-12 pb-14 sm:pt-16 sm:pb-20 overflow-visible border-b border-slate-900">
      {/* Subtle background ambient gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-blue-900/15 via-transparent to-transparent pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
        {/* Top Centered Pill Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
          <span>PREMIUM CAB &amp; TAXI RENTALS</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-black tracking-tight text-white max-w-4xl mx-auto leading-tight mb-4">
          Your Trusted Travel Partner for Gujarat &amp; Beyond
        </h1>

        {/* Hero Subtitle */}
        <p className="text-slate-300 text-xs sm:text-base font-normal max-w-2xl mx-auto leading-relaxed mb-8">
          Sanitized SUVs, Sedans &amp; MPVs for local trips, airport drop-offs &amp; long distance tours with verified professional chauffeurs.
        </p>

        {/* Action Buttons (replacing the find cabs search form) */}
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-amber-600/20 hover:shadow-amber-600/30 transition-all active:scale-95"
          >
            <span>Book Ride Now</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </Link>
          <Link
            to="/cars"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-800/80 hover:bg-slate-800 text-white font-bold text-sm sm:text-base border border-slate-700/80 transition-all active:scale-95"
          >
            <span>Explore Our Cars</span>
          </Link>
          <a
            href="tel:+919173356500"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-900/90 hover:bg-slate-900 text-slate-200 font-bold text-sm sm:text-base border border-slate-800 transition-all active:scale-95"
          >
            <Phone className="w-4 h-4 text-amber-400" />
            <span>+91 91733 56500</span>
          </a>
        </div>
      </div>
    </div>
  );
}
