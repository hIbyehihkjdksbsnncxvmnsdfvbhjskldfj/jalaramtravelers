import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Car, Phone, MessageCircle, Menu, X, ArrowLeft } from 'lucide-react';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isBookingPage = location.pathname === '/book';

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Links definition - when on booking page, show "Our Cars & Booking"
  const navLinks = isBookingPage
    ? [
      { name: 'Home', path: '/' },
      { name: 'Our Cars & Booking', path: '/book' },
      { name: 'Cab Rates', path: '/tariff' },
      { name: 'Contact', path: '/contact' }
    ]
    : [
      { name: 'Home', path: '/' },
      { name: 'Our Cars', path: '/cars' },
      { name: 'Cab Rates', path: '/tariff' },
      { name: 'About Us', path: '/about' },
      { name: 'Contact', path: '/contact' }
    ];

  const handleBack = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 bg-white/95 backdrop-blur-md border-b border-slate-200/80 ${scrolled ? 'shadow-sm py-2.5' : 'py-3.5'
        }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          {/* Brand Logo - Squircle with dark icon and Black + Orange text */}
          <Link to="/" className="flex items-center gap-2.5 group flex-shrink-0">
            <div className="w-10 h-10 rounded-xl bg-[#0B1B2B] text-white flex items-center justify-center shadow-md shadow-slate-900/10 group-hover:scale-105 transition-transform">
              <Car className="w-5 h-5 stroke-[2.2] text-white" />
            </div>
            <div className="flex items-baseline gap-1.5 font-extrabold text-lg sm:text-xl tracking-tight leading-none">
              <span className="text-slate-950 font-black tracking-tight">JALARAM</span>
              <span className="text-[#D97706] font-black tracking-tight">TRAVELERS</span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8">
            {navLinks.map((link) => (
              <NavLink
                key={link.path + link.name}
                to={link.path}
                className={({ isActive }) =>
                  `text-sm font-semibold transition-colors ${isActive
                    ? 'text-[#D97706] font-bold'
                    : 'text-slate-600 hover:text-[#D97706]'
                  }`
                }
              >
                {link.name}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Quick Actions */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Phone pill with green active dot */}
            <a
              href="tel:+919173356500"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100 transition-colors shadow-2xs"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
              <span>+91 91733 56500</span>
            </a>

            {/* Back button on /book page, or Book Ride button on other pages */}
            {isBookingPage ? (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs transition-all active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            ) : (
              <Link
                to="/book"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-xs shadow-sm hover:shadow-md transition-all active:scale-95"
              >
                Book Ride
              </Link>
            )}
          </div>

          {/* Mobile Menu & Quick Book Toggle */}
          <div className="flex md:hidden items-center gap-2">
            {isBookingPage ? (
              <button
                type="button"
                onClick={handleBack}
                className="px-3 py-1.5 border border-slate-200 text-slate-700 font-bold text-xs rounded-lg"
              >
                Back
              </button>
            ) : (
              <Link
                to="/book"
                className="px-3.5 py-1.5 bg-[#D97706] text-white font-extrabold text-xs rounded-lg shadow-sm"
              >
                Book
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-5 space-y-2 animate-fade-in shadow-lg">
          {navLinks.map((link) => (
            <NavLink
              key={link.path + link.name}
              to={link.path}
              className={({ isActive }) =>
                `block px-3.5 py-2 rounded-xl text-sm font-bold ${isActive ? 'bg-amber-50 text-[#D97706]' : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {link.name}
            </NavLink>
          ))}

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <a
              href="tel:+919173356500"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs"
            >
              <Phone className="w-3.5 h-3.5 text-[#D97706]" /> Call +91 91733 56500
            </a>
            <a
              href="https://wa.me/919173356500"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Desk
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
