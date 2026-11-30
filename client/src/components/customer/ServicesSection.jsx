import React from 'react';
import { ArrowUpRight, Navigation, MapPin, Plane, Landmark, Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ServicesSection() {
  const services = [
    {
      icon: Navigation,
      title: 'One-Way Outstation Drop',
      desc: 'Pay only for one-way travel! Ideal for inter-city travel between Ahmedabad, Surat, Vadodara, Rajkot, Mumbai and more.',
      linkText: 'Book One-Way'
    },
    {
      icon: MapPin,
      title: 'Round-Trip Getaways',
      desc: 'Enjoy comfortable family vacations and hill station trips to Mount Abu, Saputara, Udaipur, and Gir Forest at affordable daily rates.',
      linkText: 'Plan Round Trip'
    },
    {
      icon: Plane,
      title: 'Airport Pick & Drop',
      desc: '24x7 timely pickups and drop-offs to Ahmedabad Airport (AMD) and Rajkot Airport with zero delay penalty and luggage support.',
      linkText: 'Reserve Airport Cab'
    },
    {
      icon: Landmark,
      title: 'Pilgrimage & Temple Tours',
      desc: 'Special spiritual packages for Somnath, Dwarka, Ambaji, Palitana, Pavagadh, and Statue of Unity with courteous chauffeurs.',
      linkText: 'Explore Tours'
    },
    {
      icon: Briefcase,
      title: 'Corporate Travel Management',
      desc: 'Dedicated executive sedans and MPVs for business delegations, meetings, industrial visits, and corporate travel.',
      linkText: 'Corporate Booking'
    }
  ];

  return (
    <section className="py-16 sm:py-20 bg-slate-50/70 border-b border-slate-200/80 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-black tracking-widest text-[#D97706] uppercase block mb-1">
            OUR COMPREHENSIVE SERVICES
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
            Tailored Cab Solutions for Every Journey
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed mt-2">
            Whether you need a quick airport transfer or a multi-day family pilgrimage, Jalaram Travelers offers customized cab solutions tailored to your schedule.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((srv, idx) => {
            const Icon = srv.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-3xl p-7 border border-slate-200/80 shadow-sm hover:shadow-lg hover:border-amber-300 transition-all duration-300 flex flex-col justify-between group"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-amber-100/70 group-hover:bg-[#D97706] text-[#D97706] group-hover:text-white flex items-center justify-center mb-4 transition-colors">
                    <Icon className="w-6 h-6 stroke-[2]" />
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 mb-2 group-hover:text-[#D97706] transition-colors">
                    {srv.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                    {srv.desc}
                  </p>
                </div>

                <Link
                  to="/book"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 group-hover:text-[#D97706] transition-colors pt-3 border-t border-slate-100"
                >
                  <span>{srv.linkText}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
