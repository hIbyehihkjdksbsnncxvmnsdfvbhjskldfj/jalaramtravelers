import React, { useState, useEffect } from 'react';
import { Car, AlertCircle, Eye } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import api from '../../services/api';
import { formatDate, formatTime, getImageUrl } from '../../utils/formatters';

export default function DriverTripModal({ isOpen, onClose, driverId, onViewBooking }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && driverId) {
      fetchDriverTrip();
    }
  }, [isOpen, driverId]);

  const fetchDriverTrip = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/drivers/${driverId}/current-trip`);
      if (res.data && res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch driver trip:', err);
      setError(err.message || 'Failed to fetch current trip');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Driver Active Trip Details"
      maxWidth="max-w-xl"
    >
      {loading ? (
        <div className="space-y-4 py-4">
          <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-44 bg-slate-100 rounded-xl animate-pulse" />
        </div>
      ) : error ? (
        <div className="p-6 text-center text-rose-600 bg-rose-50 rounded-2xl border border-rose-200">
          <AlertCircle className="w-6 h-6 mx-auto mb-2" />
          <p className="text-xs font-semibold">{error}</p>
        </div>
      ) : data ? (
        <div className="space-y-5">
          {/* Driver Card Header */}
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-200 border border-slate-300 flex-shrink-0">
                {getImageUrl(data.driver.driver_photo) ? (
                  <img
                    src={getImageUrl(data.driver.driver_photo)}
                    alt={data.driver.driver_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-slate-700">
                    {data.driver.driver_name.charAt(0)}
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900">{data.driver.driver_name}</h4>
                <p className="text-xs text-slate-500">{data.driver.phone} • Lic: {data.driver.license_number}</p>
              </div>
            </div>
            <div>
              <Badge status={data.driver.availability} />
            </div>
          </div>

          {/* Current Trip Section */}
          {data.currentTrip ? (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                  <Car className="w-4 h-4" /> CURRENT ASSIGNED TRIP
                </span>
                <Badge status={data.currentTrip.booking_status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-amber-200/60">
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Booking ID:</span>
                  <span className="font-black text-slate-900">#JT{data.currentTrip.booking_id}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Customer:</span>
                  <span className="font-bold text-slate-900">{data.currentTrip.customer_name}</span>
                  <span className="text-slate-500 block">{data.currentTrip.customer_phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Trip Schedule:</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(data.currentTrip.booking_date)} • {formatTime(data.currentTrip.booking_time)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Taxi:</span>
                  <span className="font-bold text-slate-900">{data.currentTrip.taxi_name}</span>
                  <span className="font-mono text-slate-600 block">{data.currentTrip.vehicle_number}</span>
                </div>
              </div>

              {/* Route */}
              <div className="bg-white/80 p-3.5 rounded-xl border border-amber-200/60 text-xs space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-medium text-slate-800 truncate">From: {data.currentTrip.pickup_location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span className="font-medium text-slate-800 truncate">To: {data.currentTrip.drop_location}</span>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                {onViewBooking && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewBooking(data.currentTrip.booking_id);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-sm transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> View Full Trip in Bookings
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500">
              <p className="text-xs font-semibold">
                No active 'Confirmed' booking found for this driver in the bookings records.
              </p>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
