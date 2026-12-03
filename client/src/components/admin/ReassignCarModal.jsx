import React, { useState, useEffect } from 'react';
import { Car, Check, AlertCircle } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';

export default function ReassignCarModal({ isOpen, onClose, booking, onReassigned }) {
  const { error: toastError, success: toastSuccess } = useToast();

  const [candidateCars, setCandidateCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaxiId, setSelectedTaxiId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && booking) {
      setSelectedTaxiId(String(booking.taxi_id));
      fetchCandidateCars();
    }
  }, [isOpen, booking?.booking_id]);

  const fetchCandidateCars = async () => {
    if (!booking) return;
    try {
      setLoading(true);
      const catId = booking.category_id;
      const params = {
        booking_id: booking.booking_id,
        start_date: booking.booking_date,
        start_time: booking.booking_time || undefined,
        end_date: booking.trip_type === 'Round Trip' ? booking.end_date || undefined : undefined,
        return_time: booking.trip_type === 'Round Trip' ? booking.return_time || undefined : undefined
      };
      if (catId) params.category_id = catId;

      const res = await api.get('/taxis', { params });
      if (res.data && res.data.success) {
        setCandidateCars(res.data.data.taxis || []);
      }
    } catch (err) {
      console.error('Failed to load candidate cars:', err);
      toastError(err.message || 'Failed to load cars list');
    } finally {
      setLoading(false);
    }
  };

  const handleReassign = async (e) => {
    e.preventDefault();
    if (!selectedTaxiId) {
      toastError('Please select a physical car');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patch(`/bookings/${booking.booking_id}/reassign-taxi`, {
        taxi_id: parseInt(selectedTaxiId, 10)
      });

      if (res.data && res.data.success) {
        toastSuccess(res.data.message || 'Vehicle reassigned successfully!');
        if (onReassigned) onReassigned();
        onClose();
      }
    } catch (err) {
      console.error('Reassign car error:', err);
      toastError(err.message || 'Failed to reassign vehicle');
    } finally {
      setSubmitting(false);
    }
  };

  if (!booking) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Assign / Change Vehicle • Booking #JT${booking.booking_id}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleReassign} className="space-y-4">
        {/* Booking Summary */}
        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
          <div>
            <div className="font-extrabold text-slate-900">{booking.customer_name}</div>
            <div className="text-slate-500 font-medium">Category: {booking.category_name || booking.taxi_name}</div>
          </div>
          <div className="text-right">
            <div className="font-bold text-slate-800">{formatDate(booking.booking_date)}</div>
            <div className="text-[11px] font-mono text-slate-500">Current: {booking.vehicle_number}</div>
          </div>
        </div>

        {/* Physical Vehicle Selection */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Select Physical Vehicle from {booking.category_name || 'Fleet'}
          </label>

          {loading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : candidateCars.length === 0 ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              No physical vehicles found in this category.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {candidateCars.map((car) => {
                const isSelected = String(car.taxi_id) === String(selectedTaxiId);
                const isCurrent = String(car.taxi_id) === String(booking.taxi_id);

                return (
                  <div
                    key={car.taxi_id}
                    onClick={() => setSelectedTaxiId(String(car.taxi_id))}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-slate-900 text-sm">
                          {car.vehicle_number}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            Currently Assigned
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            car.availability === 'Available'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {car.availability}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {car.taxi_name} • {car.seats} Seats • ₹{Number(car.price_per_km).toFixed(2)}/km
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                        isSelected ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || loading || !selectedTaxiId}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm disabled:opacity-50"
          >
            {submitting ? 'Reassigning...' : 'Confirm Reassignment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
