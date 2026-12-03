import React, { useState, useEffect } from 'react';
import { Calendar, Car, UserCheck, Clock, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatTime } from '../../utils/formatters';
import { StatSkeleton } from '../../components/common/LoadingSkeleton';

export default function AdminAvailabilityPage() {
  const { error: toastError } = useToast();

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState({ cars: [], drivers: [], bookings: [] });

  const fetchAvailability = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const params = { date: selectedDate };
      if (startTime) params.start_time = `${startTime}:00`;
      if (endTime) params.end_time = `${endTime}:00`;

      const res = await api.get('/dashboard/availability', { params });
      if (res.data && res.data.success) {
        setData(res.data.data || { cars: [], drivers: [], bookings: [] });
      }
    } catch (err) {
      console.error('Failed to load availability:', err);
      toastError(err.message || 'Could not load date-wise availability');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAvailability();
  }, [selectedDate, startTime, endTime]);

  const availableCars = data.cars.filter((c) => c.is_available);
  const bookedCars = data.cars.filter((c) => !c.is_available);
  const availableDrivers = data.drivers.filter((d) => d.is_available);
  const assignedDrivers = data.drivers.filter((d) => !d.is_available);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Availability Calendar
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Check date &amp; time-wise car availability, driver assignments, and confirmed trip schedules.
          </p>
        </div>

        <button
          onClick={() => fetchAvailability(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Date & Time Filter Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
            Select Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayStr)}
              className="w-full pl-10 pr-4 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
            From Time (Optional)
          </label>
          <div className="relative">
            <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
            To Time (Optional)
          </label>
          <div className="relative">
            <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          {(startTime || endTime) && (
            <button
              type="button"
              onClick={() => {
                setStartTime('');
                setEndTime('');
              }}
              className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
            >
              Full Day
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <StatSkeleton count={4} />
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Available Cars</div>
              <div className="text-2xl font-black text-emerald-600 mt-1">{availableCars.length}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Booked Cars</div>
              <div className="text-2xl font-black text-rose-600 mt-1">{bookedCars.length}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Available Drivers</div>
              <div className="text-2xl font-black text-emerald-600 mt-1">{availableDrivers.length}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Drivers</div>
              <div className="text-2xl font-black text-amber-600 mt-1">{assignedDrivers.length}</div>
            </div>
          </div>

          {/* Cars & Drivers 2-Col Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Cars Availability */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Car className="w-4 h-4 text-amber-600" />
                <h2 className="font-extrabold text-sm text-slate-900">
                  Fleet Status on {formatDate(selectedDate)}
                </h2>
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {data.cars.map((car) => (
                  <div
                    key={car.taxi_id}
                    className={`p-3 rounded-xl border text-xs ${
                      car.is_available
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-slate-900">{car.category_name}</span>
                        <span className="ml-2 font-mono text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">
                          {car.vehicle_number}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          car.is_available
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {car.is_available ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Available
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3" /> Booked
                          </>
                        )}
                      </span>
                    </div>

                    {car.assigned_bookings?.length > 0 && (
                      <div className="mt-2 space-y-1 pl-2 border-l-2 border-rose-300">
                        {car.assigned_bookings.map((b) => (
                          <div key={b.booking_id} className="text-[11px] text-rose-900">
                            <span className="font-mono font-bold">#JT{b.booking_id}</span> • {b.customer_name} •{' '}
                            {formatDate(b.booking_date)} {formatTime(b.booking_time)}
                            {b.trip_type === 'Round Trip' && b.end_date
                              ? ` → ${formatDate(b.end_date)} ${b.return_time ? formatTime(b.return_time) : ''}`
                              : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Drivers Availability */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <UserCheck className="w-4 h-4 text-amber-600" />
                <h2 className="font-extrabold text-sm text-slate-900">
                  Drivers Status on {formatDate(selectedDate)}
                </h2>
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {data.drivers.map((drv) => (
                  <div
                    key={drv.driver_id}
                    className={`p-3 rounded-xl border text-xs ${
                      drv.is_available
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-amber-200 bg-amber-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-slate-900">{drv.driver_name}</span>
                        <span className="ml-2 text-[11px] font-mono text-slate-500">{drv.phone}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          drv.is_available
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {drv.is_available ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Available
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3" /> Assigned
                          </>
                        )}
                      </span>
                    </div>

                    {drv.assigned_bookings?.length > 0 && (
                      <div className="mt-2 space-y-1 pl-2 border-l-2 border-amber-400">
                        {drv.assigned_bookings.map((b) => (
                          <div key={b.booking_id} className="text-[11px] text-amber-950">
                            <span className="font-mono font-bold">#JT{b.booking_id}</span> • {b.vehicle_number} •{' '}
                            {formatDate(b.booking_date)} {formatTime(b.booking_time)}
                            {b.trip_type === 'Round Trip' && b.end_date
                              ? ` → ${formatDate(b.end_date)} ${b.return_time ? formatTime(b.return_time) : ''}`
                              : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
