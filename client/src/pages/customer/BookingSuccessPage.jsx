import React, { useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  CheckCircle2,
  MessageCircle,
  Copy,
  Check,
  Home,
  Calendar,
  Clock,
  MapPin,
  Car,
  User,
  Phone,
  Route,
  ArrowLeft
} from 'lucide-react';
import { formatDate, formatTime } from '../../utils/formatters';
import { copyToClipboard, getWhatsAppClickUrl } from '../../utils/whatsapp';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/common/Badge';

export default function BookingSuccessPage() {
  const location = useLocation();
  const { success: toastSuccess } = useToast();
  const [copied, setCopied] = useState(false);

  const bookingData = location.state?.booking;
  const whatsappMessage = location.state?.whatsappMessage;
  const whatsappUrl = location.state?.whatsappUrl;

  // If page was navigated directly without booking state
  if (!bookingData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-slate-200 shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Car className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No Active Booking Session</h2>
          <p className="text-sm text-slate-500">
            Please select a vehicle and submit a booking request to view your confirmation details.
          </p>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm transition-all"
          >
            Go to Booking Page
          </Link>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    if (whatsappMessage) {
      const ok = await copyToClipboard(whatsappMessage);
      if (ok) {
        setCopied(true);
        toastSuccess('Booking summary copied to clipboard!');
        setTimeout(() => setCopied(false), 3000);
      }
    }
  };

  const bookingIdFormatted = `JT${bookingData.booking_id}`;

  return (
    <div className="bg-slate-50 min-h-screen py-12 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* Success Banner */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden mb-8">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-8 text-center text-white space-y-3">
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center mx-auto ring-8 ring-white/10 shadow-lg">
              <CheckCircle2 className="w-10 h-10 text-white stroke-[2.5]" />
            </div>
            <span className="text-xs uppercase font-extrabold tracking-widest text-emerald-200">
              Booking Request Received
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Booking Request Submitted!
            </h1>
            <p className="text-emerald-100 text-sm max-w-lg mx-auto">
              Your ride request has been registered in our database. Our team will verify and confirm your booking promptly.
            </p>
            <div className="inline-block bg-emerald-900/30 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/20 text-xs font-mono font-bold mt-2">
              Booking ID: <span className="text-amber-300">{bookingIdFormatted}</span>
            </div>
          </div>

          {/* Booking Summary Card */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
                  Current Status
                </span>
                <Badge status={bookingData.status || 'Pending'} className="mt-1" />
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
                  Billing Mode
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                  Transparent Per-KM Tariff
                </span>
              </div>
            </div>

            {/* Trip Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-500" /> Customer Details
                </span>
                <p className="font-bold text-slate-900">{bookingData.customer_name}</p>
                <p className="text-xs text-slate-500">{bookingData.phone}</p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-amber-500" /> Vehicle
                </span>
                <p className="font-bold text-slate-900">{bookingData.taxi_name}</p>
                <p className="text-xs text-slate-500">
                  {bookingData.vehicle_number ? bookingData.vehicle_number : 'Assigned on confirmation'}
                </p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" /> Travel Schedule
                </span>
                <p className="font-bold text-slate-900">{formatDate(bookingData.booking_date)}</p>
                <p className="text-xs text-slate-500">{formatTime(bookingData.booking_time)}</p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5 text-amber-500" /> Trip Parameters
                </span>
                <p className="font-bold text-slate-900">{bookingData.trip_type}</p>
                <p className="text-xs text-slate-500">{bookingData.passengers} Passenger(s)</p>
              </div>
            </div>

            {/* Driver Allowance & Transparent Billing Note */}
            <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl flex items-center justify-between text-xs text-amber-950">
              <div>
                <span className="font-extrabold block text-xs sm:text-sm">Driver Allowance / Bata</span>
                <span className="text-amber-800 text-[11px]">Payable per day for outstation journeys</span>
              </div>
              <span className="text-sm sm:text-base font-black text-amber-900">₹300 / Day</span>
            </div>

            {/* Route Box */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase">Pickup Location</span>
                  <p className="text-sm font-semibold text-slate-800">{bookingData.pickup_location}</p>
                </div>
              </div>
              <div className="border-l-2 border-dashed border-slate-200 ml-1.5 pl-4 -my-1 h-4" />
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase">Drop Location</span>
                  <p className="text-sm font-semibold text-slate-800">{bookingData.drop_location}</p>
                </div>
              </div>
            </div>

            {/* Special Request */}
            {bookingData.special_request && (
              <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-100 text-xs text-amber-900">
                <span className="font-bold uppercase tracking-wider block mb-1">Special Request:</span>
                <p className="italic">"{bookingData.special_request}"</p>
              </div>
            )}

            {/* Action Buttons: WhatsApp & Copy */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
              <a
                href={whatsappUrl || getWhatsAppClickUrl('', whatsappMessage || '')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/30 transition-all transform active:scale-95 text-center"
              >
                <MessageCircle className="w-5 h-5" /> Send Booking on WhatsApp
              </a>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm border border-slate-200 transition-all"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Message'}
              </button>
            </div>

            <div className="text-center pt-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
