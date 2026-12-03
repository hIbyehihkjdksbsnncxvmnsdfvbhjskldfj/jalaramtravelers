import React, { useState, useEffect, useMemo } from 'react';
import { MessageCircle, Copy, Check, Car, UserCheck, Calendar, Phone, User, Route, Calculator } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatTime, formatCurrency, formatRatePerKm } from '../../utils/formatters';
import { copyToClipboard } from '../../utils/whatsapp';

export default function BookingActionModal({ isOpen, onClose, booking, actionType, onActionCompleted }) {
  const { error: toastError, success: toastSuccess } = useToast();

  // Reject State
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [whatsappResult, setWhatsappResult] = useState(null);
  const [copied, setCopied] = useState(false);

  // Cancel Note State
  const [adminNote, setAdminNote] = useState('');

  // Trip Price Calculator State (for Complete action)
  const [actualKm, setActualKm] = useState('');
  const [chargeableDays, setChargeableDays] = useState(1);
  const [reviewingCalc, setReviewingCalc] = useState(false);

  useEffect(() => {
    if (isOpen && booking && actionType === 'complete') {
      setActualKm(Number(booking.distance_km) > 0 ? String(booking.distance_km) : '');
      let defaultDays = 1;
      if (booking.booking_date && booking.end_date) {
        const [sY, sM, sD] = String(booking.booking_date).slice(0, 10).split('-').map(Number);
        const [eY, eM, eD] = String(booking.end_date).slice(0, 10).split('-').map(Number);
        const s = Date.UTC(sY, sM - 1, sD);
        const e = Date.UTC(eY, eM - 1, eD);
        if (!isNaN(s) && !isNaN(e) && e >= s) {
          const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24));
          defaultDays = Math.max(1, diffDays);
        }
      }
      setChargeableDays(
        booking.status === 'Completed' && booking.chargeable_days
          ? Number(booking.chargeable_days)
          : defaultDays
      );
      setReviewingCalc(false);
    }
  }, [isOpen, booking?.booking_id, booking?.booking_date, booking?.end_date, booking?.status, actionType]);

  const ratePerKm = useMemo(() => {
    const r = Number(booking?.rate_per_km ?? booking?.price_per_km ?? 0);
    return isNaN(r) ? 0 : r;
  }, [booking]);

  const calcBreakdown = useMemo(() => {
    const km = parseFloat(actualKm);
    const days = parseInt(chargeableDays, 10);
    const validKm = !isNaN(km) && km > 0 ? km : 0;
    const validDays = !isNaN(days) && days >= 1 ? days : 1;
    const distanceCharge = Math.round(validKm * ratePerKm * 100) / 100;
    const driverAllowance = Math.round(validDays * 300 * 100) / 100;
    const totalAmount = Math.round((distanceCharge + driverAllowance) * 100) / 100;
    return { validKm, validDays, distanceCharge, driverAllowance, totalAmount };
  }, [actualKm, chargeableDays, ratePerKm]);

  const quickReasons = [
    'Taxi unavailable',
    'Driver unavailable',
    'Requested time unavailable',
    'Route unavailable',
    'Customer unreachable on phone'
  ];

  if (!booking) return null;

  // Handle Reject Action
  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      toastError('Please enter or select a rejection reason.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patch(`/bookings/${booking.booking_id}/reject`, {
        rejection_reason: rejectionReason.trim()
      });

      if (res.data && res.data.success) {
        toastSuccess(`Booking #JT${booking.booking_id} rejected.`);
        setWhatsappResult(res.data.data);
        if (onActionCompleted) onActionCompleted();
      }
    } catch (err) {
      console.error('Rejection error:', err);
      toastError(err.message || 'Failed to reject booking.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Complete Action (with Trip Price Calculator)
  const handleComplete = async () => {
    if (booking.status !== 'Confirmed') {
      toastError(`Cannot complete booking in '${booking.status}' status.`);
      return;
    }
    const km = parseFloat(actualKm);
    const days = parseInt(chargeableDays, 10);
    if (isNaN(km) || km <= 0) {
      toastError('Please enter valid Actual Travelled Kilometres (> 0).');
      return;
    }
    if (isNaN(days) || days < 1) {
      toastError('Chargeable days must be at least 1.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patch(`/bookings/${booking.booking_id}/complete`, {
        actual_km: km,
        chargeable_days: days
      });

      if (res.data && res.data.success) {
        toastSuccess(res.data.message || `Trip #JT${booking.booking_id} completed!`);
        if (onActionCompleted) onActionCompleted();
        onClose();
      }
    } catch (err) {
      console.error('Complete error:', err);
      toastError(err.message || 'Failed to complete trip.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Cancel Action
  const handleCancel = async () => {
    try {
      setSubmitting(true);
      const res = await api.patch(`/bookings/${booking.booking_id}/cancel`, {
        admin_note: adminNote.trim()
      });

      if (res.data && res.data.success) {
        toastSuccess(`Booking #JT${booking.booking_id} cancelled. Assets released.`);
        if (onActionCompleted) onActionCompleted();
        onClose();
      }
    } catch (err) {
      console.error('Cancel error:', err);
      toastError(err.message || 'Failed to cancel booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (whatsappResult?.whatsappMessage) {
      const ok = await copyToClipboard(whatsappResult.whatsappMessage);
      if (ok) {
        setCopied(true);
        toastSuccess('WhatsApp rejection message copied!');
        setTimeout(() => setCopied(false), 3000);
      }
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        actionType === 'details'
          ? `Booking Details • #JT${booking.booking_id}`
          : actionType === 'reject'
          ? `Reject Booking • #JT${booking.booking_id}`
          : actionType === 'complete'
          ? `Complete Trip • #JT${booking.booking_id}`
          : `Cancel Booking • #JT${booking.booking_id}`
      }
      maxWidth={actionType === 'details' ? 'max-w-3xl' : 'max-w-lg'}
    >
      {/* 1. DETAILS VIEW */}
      {actionType === 'details' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Status</span>
              <Badge status={booking.status} className="mt-1" />
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Rate / KM</span>
              <span className="text-xl font-black text-slate-900">
                {formatRatePerKm(booking.rate_per_km ?? booking.price_per_km) || (
                  <span className="text-slate-400 text-sm font-normal italic">Rate not available</span>
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Customer info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-500" /> Customer
              </span>
              <p className="text-sm font-bold text-slate-900">{booking.customer_name}</p>
              <p className="text-slate-600 font-medium">{booking.phone}</p>
            </div>

            {/* Travel schedule */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500" /> Schedule
              </span>
              <p className="text-sm font-bold text-slate-900">{formatDate(booking.booking_date)}</p>
              <p className="text-slate-600 font-medium">{formatTime(booking.booking_time)}</p>
            </div>

            {/* Taxi info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-amber-500" /> Assigned Vehicle
              </span>
              <p className="text-sm font-bold text-slate-900">{booking.category_name || booking.taxi_name || 'N/A'}</p>
              <p className="text-slate-700 font-mono font-bold text-xs">Reg: {booking.vehicle_number || 'N/A'}</p>
            </div>

            {/* Driver info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-500" /> Assigned Driver
              </span>
              <p className="text-sm font-bold text-slate-900">{booking.driver_name || 'None Assigned'}</p>
              <p className="text-slate-600 font-medium">{booking.driver_phone ? `Phone: ${booking.driver_phone}` : 'Pending assignment'}</p>
            </div>
          </div>

          {/* Pickup and Drop */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1" />
              <div>
                <span className="text-slate-400 font-bold uppercase">Pickup:</span>
                <p className="text-sm font-semibold text-slate-800">{booking.pickup_location}</p>
              </div>
            </div>
            <div className="border-l-2 border-dashed border-slate-200 ml-1 pl-4 -my-1 h-3" />
            <div className="flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 mt-1" />
              <div>
                <span className="text-slate-400 font-bold uppercase">Drop:</span>
                <p className="text-sm font-semibold text-slate-800">{booking.drop_location}</p>
              </div>
            </div>
          </div>

          {/* Saved Trip Fare Breakdown (for Completed or Calculated Trips) */}
          {(booking.status === 'Completed' || Number(booking.total_amount) > 0) && (
            <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 text-xs space-y-2">
              <div className="font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-emerald-700" /> Final Trip Fare Summary
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div>
                  <span className="text-slate-500 block">Actual KM</span>
                  <span className="font-bold text-slate-900">{Number(booking.distance_km || 0)} km</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Chargeable Days</span>
                  <span className="font-bold text-slate-900">{booking.chargeable_days || 1} Day(s)</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Driver Allowance</span>
                  <span className="font-bold text-slate-900">{formatCurrency(booking.driver_allowance || 0)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Final Total Amount</span>
                  <span className="font-black text-emerald-700 text-sm">{formatCurrency(booking.total_amount || 0)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Passengers & Trip Type */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-400 font-bold uppercase block">Trip Type</span>
              <span className="font-bold text-slate-900">{booking.trip_type}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Passengers</span>
              <span className="font-bold text-slate-900">{booking.passengers}</span>
            </div>
          </div>

          {booking.special_request && (
            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
              <span className="font-bold uppercase tracking-wider block mb-1">Special Request:</span>
              <p className="italic">"{booking.special_request}"</p>
            </div>
          )}

          {booking.rejection_reason && (
            <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900">
              <span className="font-bold uppercase tracking-wider block mb-1">Rejection Reason:</span>
              <p>{booking.rejection_reason}</p>
            </div>
          )}

          {booking.admin_note && (
            <div className="p-3.5 bg-slate-100 rounded-xl border border-slate-200 text-xs text-slate-700">
              <span className="font-bold uppercase tracking-wider block mb-1">Admin Note:</span>
              <p>{booking.admin_note}</p>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              onClick={onClose}
              className="px-5 py-2 bg-slate-100 text-slate-800 font-bold text-xs rounded-xl hover:bg-slate-200 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* 2. REJECT VIEW */}
      {actionType === 'reject' && (
        <div>
          {whatsappResult ? (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 space-y-1">
                <p className="font-bold">Booking #JT{booking.booking_id} Rejected</p>
                <p>You can send the rejection notice to the customer on WhatsApp.</p>
              </div>

              <div className="bg-slate-50 text-slate-800 border border-slate-200 rounded-xl p-4 text-xs font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                {whatsappResult.whatsappMessage}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <a
                  href={whatsappResult.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                >
                  <MessageCircle className="w-4 h-4" /> Send WhatsApp
                </a>
                <button
                  onClick={handleCopyWhatsApp}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-200"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReject} className="space-y-4">
              <p className="text-xs text-slate-600">
                Please specify a clear reason for rejecting booking #JT{booking.booking_id}.
              </p>

              {/* Quick Reason Chips */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Quick Reason Options:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {quickReasons.map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setRejectionReason(r)}
                      className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                        rejectionReason === r
                          ? 'bg-rose-500 text-white border-rose-500 font-bold'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Rejection Reason (Required) *
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Type custom rejection explanation here..."
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !rejectionReason.trim()}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl disabled:opacity-50"
                >
                  {submitting ? 'Rejecting...' : 'Reject Booking'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* 3. COMPLETE TRIP WITH FARE CALCULATOR */}
      {actionType === 'complete' && (
        <div className="space-y-4">
          {/* Trip Summary */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900">
                #JT{booking.booking_id} • {booking.customer_name}
              </span>
              <span className="font-black text-amber-700">
                ₹{ratePerKm.toFixed(2)}/km
              </span>
            </div>
            <div className="text-slate-600">
              Car: <strong className="text-slate-800">{booking.category_name || booking.taxi_name}</strong> ({booking.vehicle_number}) • Driver: <strong className="text-slate-800">{booking.driver_name || 'N/A'}</strong>
            </div>
            <div className="text-slate-500">
              {booking.pickup_location} → {booking.drop_location}
            </div>
            <div className="text-slate-500">
              Dates: {formatDate(booking.booking_date)}
              {booking.trip_type === 'Round Trip' && booking.end_date ? ` → ${formatDate(booking.end_date)}` : ''}
            </div>
          </div>

          {booking.status !== 'Confirmed' ? (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold">
              This booking is already in <strong>{booking.status}</strong> status and cannot be completed again.
            </div>
          ) : !reviewingCalc ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Actual Travelled KM *
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={actualKm}
                    onChange={(e) => setActualKm(e.target.value)}
                    placeholder="e.g. 200"
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Chargeable Days *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={chargeableDays}
                    onChange={(e) => setChargeableDays(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Live Calculation Breakdown */}
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-2">
                <div className="flex justify-between text-slate-700">
                  <span>Distance Charge ({calcBreakdown.validKm} km × ₹{ratePerKm.toFixed(2)})</span>
                  <span className="font-bold text-slate-900">{formatCurrency(calcBreakdown.distanceCharge)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Driver Allowance ({calcBreakdown.validDays} day × ₹300)</span>
                  <span className="font-bold text-slate-900">{formatCurrency(calcBreakdown.driverAllowance)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-amber-200 text-sm font-black text-slate-900">
                  <span>Total Trip Amount</span>
                  <span className="text-emerald-700">{formatCurrency(calcBreakdown.totalAmount)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!calcBreakdown.validKm || calcBreakdown.validKm <= 0}
                  onClick={() => setReviewingCalc(true)}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl disabled:opacity-50"
                >
                  Review Calculation
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 space-y-2">
                <p className="font-extrabold text-sm">Confirm Final Trip Fare &amp; Complete</p>
                <div className="flex justify-between">
                  <span>Actual KM:</span>
                  <strong>{calcBreakdown.validKm} km</strong>
                </div>
                <div className="flex justify-between">
                  <span>Distance Charge:</span>
                  <strong>{formatCurrency(calcBreakdown.distanceCharge)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Driver Allowance ({calcBreakdown.validDays} day(s)):</span>
                  <strong>{formatCurrency(calcBreakdown.driverAllowance)}</strong>
                </div>
                <div className="flex justify-between pt-2 border-t border-emerald-200 text-sm font-black">
                  <span>Final Total Amount:</span>
                  <span className="text-emerald-700">{formatCurrency(calcBreakdown.totalAmount)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setReviewingCalc(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Edit Values
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleComplete}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl disabled:opacity-50"
                >
                  {submitting ? 'Completing...' : 'Confirm & Complete Trip'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. CANCEL TRIP VIEW */}
      {actionType === 'cancel' && (
        <div className="space-y-4">
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 space-y-1">
            <p className="font-bold">Cancel Booking #JT{booking.booking_id}?</p>
            <p>
              This will mark the booking <strong>Cancelled</strong> and immediately release any assigned driver and vehicle back to <strong>Available</strong>.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Admin Note / Cancellation Reason (Optional)
            </label>
            <textarea
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="e.g. Customer cancelled due to personal emergency..."
              className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleCancel}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
