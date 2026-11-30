import React from 'react';
import { Armchair, UserCheck, Tag, Smartphone, ShieldCheck, Headphones } from 'lucide-react';

export default function WhyChooseUs() {
  const reasons = [
    {
      icon: Armchair,
      title: 'Comfortable Travel',
      description: 'Clean, air-conditioned, well-maintained vehicles ensuring an ultra-smooth journey across highways and cities.'
    },
    {
      icon: UserCheck,
      title: 'Experienced Drivers',
      description: 'Verified, courteous chauffeurs with deep route knowledge, defensive driving training, and punctual habits.'
    },
    {
      icon: Tag,
      title: 'Affordable Pricing',
      description: 'Transparent per-kilometer rates with no hidden fees, surge pricing shocks, or unexpected overheads.'
    },
    {
      icon: Smartphone,
      title: 'Instant Booking',
      description: 'Simple 1-step online booking with no login or registration needed. Instant confirmation on WhatsApp.'
    },
    {
      icon: ShieldCheck,
      title: 'Reliable & Safe',
      description: '100% on-time pickup guarantee, emergency roadside assistance, and GPS monitored travel.'
    },
    {
      icon: Headphones,
      title: '24/7 Support Desk',
      description: 'Dedicated travel desk ready to assist with custom itineraries, trip modifications, and emergency inquiries.'
    }
  ];

  return (
    <section className="py-16 sm:py-20 bg-white text-slate-900 border-b border-slate-200/80 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-black tracking-widest text-[#D97706] uppercase block mb-1">
            WHY CHOOSE JALARAM TRAVELERS
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
            Committed to Safety, Comfort &amp; Trust
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed mt-2">
            We provide top-tier travel experiences prioritizing passenger comfort, punctual arrivals, and transparent per-KM billing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reasons.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={index}
                className="bg-slate-50 border border-slate-200/80 hover:border-amber-300 p-7 rounded-3xl transition-all duration-300 transform hover:-translate-y-1 shadow-sm hover:shadow-lg group"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-100/70 group-hover:bg-[#D97706] text-[#D97706] group-hover:text-white flex items-center justify-center mb-4 transition-colors">
                  <Icon className="w-6 h-6 stroke-[2]" />
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 mb-2 group-hover:text-[#D97706] transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
