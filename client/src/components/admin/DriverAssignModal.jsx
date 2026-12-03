import React, { useState, useEffect } from 'react';
import { Phone, Check, AlertCircle, ArrowRight, MessageCircle, Copy } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl, formatDate, formatTime } from '../../utils/formatters';
import { copyToClipboard } from '../../utils/whatsapp';

export default function DriverAssignModal({ isOpen, onClose, booking, onConfirmed }) {
  const { error: toastError, success: toastSuccess } = useToast();

  const [availableDrivers, setAvailableDrivers] = useState([]);
  const [loadingDrivers, setLoadingDrivers] = useState(true);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [step, setStep] = useState('select'); // 'select' | 'confirm' | 'whatsapp'
  const [submitting, setSubmitting] = useState(false);
  const [confirmedResult, setConfirmedResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen && booking) {
      setStep('select');
      setSelectedDriver(null);
      setConfirmedResult(null);
      fetchAvailableDrivers();
    }
  }, [isOpen, booking?.booking_id, booking?.booking_date, booking?.end_date]);

  const fetchAvailableDrivers = async () => {
    if (!booking) return;
    try {
      setLoadingDrivers(true);
      const res = await api.get('/drivers', {
        params: {
          available_only: 'true',
          booking_id: booking.booking_id,
          start_date: booking.booking_date,
          start_time: booking.booking_time || undefined,
          end_date: booking.trip_type === 'Round Trip' ? booking.end_date || undefined : undefined,
          return_time: booking.trip_type === 'Round Trip' ? booking.return_time || undefined : undefined
        }
      });
      if (res.data && res.data.success) {
        setAvailableDrivers(res.data.data.drivers || []);
      }
    } catch (err) {
      console.error('Failed to load available drivers:', err);
      toastError(err.message || 'Could not load available drivers list');
    } finally {
      setLoadingDrivers(false);
    }
  };

  const handleConfirmAssignment = async () => {
    if (!selectedDriver) {
      toastError('Please select a driver first');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patch(`/bookings/${booking.booking_id}/confirm`, {
        driver_id: selectedDriver.driver_id
      });

      if (res.data && res.data.success) {
        toastSuccess(`Booking #JT${booking.booking_id} Confirmed with Driver ${selectedDriver.driver_name}!`);
        setConfirmedResult(res.data.data);
        setStep('whatsapp');
        if (onConfirmed) onConfirmed(res.data.data.booking);
      }
    } catch (err) {
      console.error('Confirmation error:', err);
      toastError(err.message || 'Failed to confirm booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (confirmedResult?.whatsappMessage) {
      const ok = await copyToClipboard(confirmedResult.whatsappMessage);
      if (ok) {
        setCopied(true);
        toastSuccess('WhatsApp message copied to clipboard!');
        setTimeout(() => setCopied(false), 3000);
      }
    }
  };

  if (!booking) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        step === 'whatsapp'
          ? 'Booking Confirmed • WhatsApp Notification'
          : step === 'confirm'
          ? 'Confirm Driver Assignment'
          : 'Assign Available Driver'
      }
      maxWidth="max-w-2xl"
    >
      {/* STEP 1: Select Available Driver */}
      {step === 'select' && (
        <div className="space-y-5">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-900">Booking #JT{booking.booking_id}:</span> {booking.customer_name}
              <div className="text-[11px] text-slate-500 mt-0.5">
                Vehicle: <span className="font-bold text-slate-800">{booking.category_name || booking.taxi_name}</span> • Reg: <span className="font-mono font-bold text-slate-900">{booking.vehicle_number}</span>
              </div>
            </div>
            <div className="text-slate-500 font-medium text-right">
              <div>{formatDate(booking.booking_date)} • {formatTime(booking.booking_time)}</div>
              {booking.trip_type === 'Round Trip' && booking.end_date && (
                <div className="text-[11px]">
                  Return: {formatDate(booking.end_date)}{booking.return_time ? ` • ${formatTime(booking.return_time)}` : ''}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Available Drivers for Trip Dates ({availableDrivers.length})
            </h4>

            {loadingDrivers ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : availableDrivers.length === 0 ? (
              <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 space-y-2">
                <AlertCircle className="w-8 h-8 mx-auto text-rose-600" />
                <p className="font-bold text-sm">No Active Drivers Available</p>
                <p className="text-xs text-rose-700">
                  All registered drivers are currently on assigned trips or marked inactive. Please wait for an active trip to finish or add a new driver.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {availableDrivers.map((driver) => (
                  <div
                    key={driver.driver_id}
                    onClick={() => setSelectedDriver(driver)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                      selectedDriver?.driver_id === driver.driver_id
                        ? 'border-amber-500 bg-amber-50/50 shadow-sm ring-2 ring-amber-400/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full bg-slate-100 overflow-hidden border border-slate-200 flex-shrink-0">
                        {getImageUrl(driver.driver_photo) ? (
                          <img
                            src={getImageUrl(driver.driver_photo)}
                            alt={driver.driver_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-slate-600 bg-slate-200 text-xs">
                            {driver.driver_name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <h5 className="font-bold text-sm text-slate-900">{driver.driver_name}</h5>
                        <p className="text-xs text-slate-500 flex items-center gap-2">
                          <Phone className="w-3 h-3 text-slate-400" /> {driver.phone} • Lic: {driver.license_number}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                        Available
                      </span>
                      <button
                        type="button"
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          selectedDriver?.driver_id === driver.driver_id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {selectedDriver?.driver_id === driver.driver_id ? 'Selected' : 'Select'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedDriver}
              onClick={() => setStep('confirm')}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm"
            >
              Proceed to Confirm <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Final Verification Dialog */}
      {step === 'confirm' && (
        <div className="space-y-5">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 font-medium">
            Confirm this booking with selected driver? Upon confirmation, the booking status will update to <strong>Confirmed</strong>, and both the taxi and driver will be marked <strong>Unavailable</strong>.
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div>
              <span className="text-slate-400 font-bold uppercase block">Customer:</span>
              <span className="font-bold text-slate-900">{booking.customer_name} ({booking.phone})</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Schedule:</span>
              <span className="font-bold text-slate-900">{formatDate(booking.booking_date)} at {formatTime(booking.booking_time)}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Pickup Location:</span>
              <span className="font-semibold text-slate-800">{booking.pickup_location}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Drop Location:</span>
              <span className="font-semibold text-slate-800">{booking.drop_location}</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Taxi:</span>
              <span className="font-bold text-slate-900">{booking.taxi_name} ({booking.vehicle_number || 'N/A'})</span>
            </div>
            <div>
              <span className="text-slate-400 font-bold uppercase block">Selected Driver:</span>
              <span className="font-bold text-amber-700">{selectedDriver.driver_name} ({selectedDriver.phone})</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStep('select')}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Back to Driver List
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmAssignment}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                {submitting ? 'Confirming...' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: WhatsApp Dispatch Card */}
      {step === 'whatsapp' && confirmedResult && (
        <div className="space-y-5">
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs flex items-center gap-3">
            <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <div>
              <p className="font-bold">Booking Successfully Confirmed!</p>
              <p>You can now send the official confirmation message to the customer via WhatsApp.</p>
            </div>
          </div>

          <div className="bg-slate-50 text-slate-800 rounded-2xl p-4 text-xs font-mono whitespace-pre-wrap max-h-56 overflow-y-auto border border-slate-200">
            {confirmedResult.whatsappMessage}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a
              href={confirmedResult.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all text-center"
            >
              <MessageCircle className="w-4 h-4" /> Send WhatsApp Message
            </a>

            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-200 transition-all"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy Message'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
