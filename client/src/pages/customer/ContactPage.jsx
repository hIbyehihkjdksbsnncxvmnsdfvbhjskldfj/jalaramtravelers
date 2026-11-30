import React, { useState } from 'react';
import { Phone, MessageCircle, MapPin, Send, CheckCircle2, User, Clock } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ContactPage() {
  const { success: toastSuccess, error: toastError } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    message: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Please enter your name';

    const phoneClean = formData.phone.replace(/[\s\-\(\)\+]/g, '');
    const phoneRegex = /^(?:(?:\+|0{0,2})91(\s*[\-]\s*)?|[0]?)?[6789]\d{9}$/;
    if (!formData.phone.trim()) {
      errors.phone = 'Please enter your phone number';
    } else if (!phoneRegex.test(phoneClean)) {
      errors.phone = 'Please enter a valid 10-digit Indian mobile number';
    }

    if (!formData.message.trim()) errors.message = 'Please enter your message or inquiry';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      const res = await api.post('/contact', {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        message: formData.message.trim()
      });

      if (res.data && res.data.success) {
        toastSuccess('Your message has been received! We will call you back shortly.');
        setSubmitted(true);
        setFormData({ name: '', phone: '', message: '' });
      }
    } catch (err) {
      console.error('Contact submit error:', err);
      toastError(err.message || 'Failed to submit your message. Please call us directly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50/60 min-h-screen pb-16">
      {/* Dark Navy Header Banner */}
      <div className="bg-[#0B1B2B] text-white pt-10 pb-12 sm:pt-14 sm:pb-16 px-4 text-center border-b border-slate-800">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-extrabold tracking-widest uppercase mb-4 shadow-sm">
            <span>GET IN TOUCH</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white mb-2.5">
            Contact Jalaram Travelers
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-normal max-w-xl mx-auto">
            Have questions about custom routes, multiday tour packages, or corporate bookings? Reach out to us or send an inquiry below.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Details Card (5 cols) */}
          <div className="lg:col-span-5 bg-white text-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-7">
            <div>
              <h3 className="text-xl font-black text-slate-900 mb-1.5">Customer Support Desk</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Our helpline operates 24 hours a day, 7 days a week to support travelers with immediate reservations and roadside guidance.
              </p>
            </div>

            <div className="space-y-5 text-xs">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-[#D97706] flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-extrabold uppercase tracking-wider">Call Us (24/7)</span>
                  <a href="tel:+919173356500" className="text-sm font-bold text-slate-900 hover:text-[#D97706] transition-colors">
                    +91 91733 56500
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-extrabold uppercase tracking-wider">WhatsApp Chat</span>
                  <a
                    href="https://wa.me/919173356500"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-bold text-slate-900 hover:text-emerald-600 transition-colors"
                  >
                    +91 91733 56500
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-extrabold uppercase tracking-wider">Head Office</span>
                  <p className="text-slate-700 font-medium">
                    Shop 12, Shrinathji Complex, SG Highway, Ahmedabad, Gujarat 380054
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-extrabold uppercase tracking-wider">Operating Hours</span>
                  <p className="text-slate-700 font-medium">
                    Fleet Dispatch: 24/7/365 • Office: 8:00 AM - 10:00 PM
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form Card (7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm">
            <h3 className="text-xl font-black text-slate-900 mb-1">Send an Inquiry</h3>
            <p className="text-xs text-slate-500 mb-6">
              Enter your details below and our team will get back to you with custom quotes.
            </p>

            {submitted ? (
              <div className="p-8 text-center bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-900 space-y-4">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold">Message Sent Successfully!</h4>
                <p className="text-xs text-emerald-700 max-w-sm mx-auto">
                  Thank you for reaching out to Jalaram Travelers. Our customer care team will call your phone shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-5 py-2.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 transition-colors"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Your Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      name="name"
                      placeholder="e.g. Hitesh Vora"
                      value={formData.name}
                      onChange={handleChange}
                      className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${
                        formErrors.name ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                      }`}
                    />
                  </div>
                  {formErrors.name && <p className="text-xs text-rose-600 mt-1">{formErrors.name}</p>}
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Phone Number (10 Digits) *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="tel"
                      name="phone"
                      placeholder="e.g. 9879012345"
                      maxLength={15}
                      value={formData.phone}
                      onChange={handleChange}
                      className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${
                        formErrors.phone ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                      }`}
                    />
                  </div>
                  {formErrors.phone && <p className="text-xs text-rose-600 mt-1">{formErrors.phone}</p>}
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Your Message / Requirements *
                  </label>
                  <textarea
                    name="message"
                    rows={4}
                    placeholder="e.g. Inquiring for 5-day Dwarka-Somnath-Gir package for 6 people..."
                    value={formData.message}
                    onChange={handleChange}
                    className={`w-full p-3.5 text-xs sm:text-sm bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${
                      formErrors.message ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.message && <p className="text-xs text-rose-600 mt-1">{formErrors.message}</p>}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-xs sm:text-sm shadow-md shadow-amber-600/20 hover:shadow-amber-600/30 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    'Sending...'
                  ) : (
                    <>
                      <Send className="w-4 h-4" /> Send Message
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
