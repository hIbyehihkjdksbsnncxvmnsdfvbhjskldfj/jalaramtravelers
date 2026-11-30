import React from 'react';
import { Link } from 'react-router-dom';
import { Car, Phone, MessageCircle, MapPin, ShieldCheck } from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white text-slate-600 border-t border-slate-200">
      {/* Main Footer Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3.5">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B1B2B] text-white flex items-center justify-center shadow-md">
                <Car className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="flex items-baseline gap-1.5 font-extrabold text-base tracking-tight leading-none">
                <span className="text-slate-950 font-black">JALARAM</span>
                <span className="text-[#D97706] font-black">TRAVELERS</span>
              </div>
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-500">
              Premium provider of safe, comfortable outstation and local taxi rental services across Gujarat and Western India with verified drivers and transparent per-KM billing.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200/60 text-xs text-amber-800 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D97706]" /> 100% Verified Chauffeurs
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-4">Quick Links</h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <Link to="/" className="hover:text-[#D97706] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#D97706] transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/cars" className="hover:text-[#D97706] transition-colors">
                  Our Cars
                </Link>
              </li>
              <li>
                <Link to="/tariff" className="hover:text-[#D97706] transition-colors">
                  Cab Rates
                </Link>
              </li>
              <li>
                <Link to="/book" className="hover:text-[#D97706] transition-colors">
                  Book a Taxi
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#D97706] transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Routes */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-4">Popular Routes</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-500">
              <li>Rajkot ⇄ Somnath &amp; Dwarka</li>
              <li>Rajkot ⇄ Ahmedabad</li>
              <li>Rajkot ⇄ Gir</li>
              <li>Rajkot ⇄ Mount Abu</li>
              <li>Rajkot ⇄ Rajsthan</li>
              <li>Rajkot ⇄ Mumbai</li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="text-slate-900 font-bold text-xs tracking-wider uppercase mb-4">Contact Desk</h4>
            <ul className="space-y-3 text-xs sm:text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D97706] flex-shrink-0 mt-0.5" />
                <span className="text-slate-500">Shop 12, Shrinathji Complex, SG Highway, Ahmedabad, Gujarat</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D97706] flex-shrink-0" />
                <a href="tel:+919173356500" className="hover:text-[#D97706] font-bold text-slate-800">
                  +91 91733 56500
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <a
                  href="https://wa.me/919173356500"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-700 font-bold text-slate-800"
                >
                  +91 91733 56500 (WhatsApp)
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 font-medium">
            © {currentYear} Jalaram Travelers. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
