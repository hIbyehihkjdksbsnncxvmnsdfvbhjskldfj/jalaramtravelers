import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  UserCheck,
  Plus,
  Search,
  Edit2,
  Trash2,
  RefreshCw,
  Eye,
  Phone,
  Navigation,
  Car,
  Calendar,
  Clock
} from 'lucide-react';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import DriverFormModal from '../../components/admin/DriverFormModal';
import DriverTripModal from '../../components/admin/DriverTripModal';
import { TableSkeleton, EmptyState } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl, formatDate, formatTime } from '../../utils/formatters';

export default function AdminDriversPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { error: toastError, success: toastSuccess } = useToast();
  const navigate = useNavigate();

  const urlStatus = searchParams.get('status') || 'All';
  const urlSearch = searchParams.get('search') || '';

  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState(urlStatus);

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);

  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [tripDriverId, setTripDriverId] = useState(null);

  // Date & Time Availability Filter + Upcoming Schedule Modal
  const [checkDate, setCheckDate] = useState('');
  const [checkStartTime, setCheckStartTime] = useState('');
  const [checkEndTime, setCheckEndTime] = useState('');
  const [scheduleDriver, setScheduleDriver] = useState(null);

  const fetchDrivers = async (isManual = false, overrideFilters = {}) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const currentStatus = overrideFilters.status !== undefined ? overrideFilters.status : statusFilter;
      const currentSearch = overrideFilters.search !== undefined ? overrideFilters.search : searchTerm;

      const params = {
        search: currentSearch.trim(),
        include_schedule: 'true'
      };
      if (currentStatus !== 'All') {
        params.status = currentStatus;
      }
      if (checkDate) {
        params.start_date = checkDate;
        if (checkStartTime) params.start_time = `${checkStartTime}:00`;
        if (checkEndTime) params.end_time = `${checkEndTime}:00`;
      }

      const res = await api.get('/drivers', { params });
      if (res.data && res.data.success) {
        setDrivers(res.data.data.drivers || []);
      }
    } catch (err) {
      console.error('Failed to load drivers:', err);
      toastError(err.message || 'Failed to load drivers list');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const currentUrlStatus = searchParams.get('status') || 'All';
    const currentUrlSearch = searchParams.get('search') || '';
    setStatusFilter(currentUrlStatus);
    setSearchTerm(currentUrlSearch);
    fetchDrivers(false, { status: currentUrlStatus, search: currentUrlSearch });
  }, [searchParams, checkDate, checkStartTime, checkEndTime]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchDrivers();
  };

  const handleOpenAdd = () => {
    setSelectedDriver(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (driver) => {
    setSelectedDriver(driver);
    setFormModalOpen(true);
  };

  const handleOpenTrip = (driver) => {
    setTripDriverId(driver.driver_id);
    setTripModalOpen(true);
  };

  const handleToggleAvailability = async (driver) => {
    const newAvail = driver.availability === 'Available' ? 'Unavailable' : 'Available';
    try {
      const res = await api.patch(`/drivers/${driver.driver_id}/availability`, {
        availability: newAvail
      });
      if (res.data && res.data.success) {
        toastSuccess(`${driver.driver_name} availability set to ${newAvail}`);
        fetchDrivers();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update driver availability');
    }
  };

  const handleToggleStatus = async (driver) => {
    const newStatus = driver.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await api.patch(`/drivers/${driver.driver_id}/status`, {
        status: newStatus
      });
      if (res.data && res.data.success) {
        toastSuccess(`${driver.driver_name} marked ${newStatus}`);
        fetchDrivers();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update driver status');
    }
  };

  const handleDeleteDriver = async (driver) => {
    if (window.confirm(`Are you sure you want to delete/deactivate '${driver.driver_name}'?`)) {
      try {
        const res = await api.delete(`/drivers/${driver.driver_id}`);
        if (res.data && res.data.success) {
          toastSuccess(res.data.message || 'Driver removed successfully');
          fetchDrivers();
        }
      } catch (err) {
        toastError(err.message || 'Failed to delete driver');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Driver & Chauffeur Roster
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage professional drivers, license records, duty availability, and live trip assignments.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchDrivers(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl shadow-md transition-all"
          >
            <Plus className="w-4 h-4" /> Add Driver
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <form onSubmit={handleSearch} className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by driver name, phone, license..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </form>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <span className="text-xs font-bold text-slate-500">Status:</span>
            {['All', 'Active', 'Inactive'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === st
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Date & Time Availability Check Bar */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Check Availability Date
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="date"
                value={checkDate}
                onChange={(e) => setCheckDate(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              From Time (Optional)
            </label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="time"
                value={checkStartTime}
                onChange={(e) => setCheckStartTime(e.target.value)}
                disabled={!checkDate}
                className="w-full pl-9 pr-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
              />
            </div>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              To Time (Optional)
            </label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="time"
                value={checkEndTime}
                onChange={(e) => setCheckEndTime(e.target.value)}
                disabled={!checkDate}
                className="w-full pl-9 pr-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
              />
            </div>
          </div>
          <div className="sm:col-span-3 flex items-center gap-2 justify-end">
            {checkDate && (
              <button
                type="button"
                onClick={() => {
                  setCheckDate('');
                  setCheckStartTime('');
                  setCheckEndTime('');
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Clear Date
              </button>
            )}
            <Link
              to="/admin/availability"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs rounded-xl transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" /> Calendar
            </Link>
          </div>
        </div>
      </div>

      {/* Drivers Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : drivers.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Driver</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">License Number</th>
                  <th className="py-3.5 px-4">Address</th>
                  <th className="py-3.5 px-4">Availability</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Current Trip</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.map((driver) => {
                  const img = getImageUrl(driver.driver_photo);
                  return (
                    <tr key={driver.driver_id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Driver Photo & Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                            {img ? (
                              <img src={img} alt={driver.driver_name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-bold text-slate-700 bg-slate-200 text-xs">
                                {driver.driver_name.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{driver.driver_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">ID: #{driver.driver_id}</div>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">
                        {driver.phone}
                      </td>

                      {/* License */}
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {driver.license_number}
                      </td>

                      {/* Address */}
                      <td className="py-3 px-4 text-slate-500 max-w-[160px] truncate" title={driver.address}>
                        {driver.address || 'N/A'}
                      </td>

                      {/* Availability */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <Badge status={driver.availability} />
                          {driver.active_trip && (
                            <div className="text-[10px] text-rose-700 font-medium">
                              #JT{driver.active_trip.booking_id}: {formatDate(driver.active_trip.booking_date)} {formatTime(driver.active_trip.booking_time)}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(driver)}
                          className="focus:outline-none"
                          title="Click to toggle status"
                        >
                          <Badge status={driver.status} />
                        </button>
                      </td>

                      {/* Schedule & Active Trip */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setScheduleDriver(driver)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold rounded-lg border border-amber-200/80 transition-colors"
                          >
                            <Calendar className="w-3 h-3" /> Schedule ({driver.upcoming_bookings?.length || 0})
                          </button>
                          {driver.availability === 'Unavailable' && (
                            <button
                              type="button"
                              onClick={() => handleOpenTrip(driver)}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg transition-colors"
                              title="View Active Trip"
                            >
                              <Navigation className="w-3 h-3 text-amber-600" />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(driver)}
                            className="p-1.5 bg-slate-100 hover:bg-amber-100 hover:text-amber-700 text-slate-600 rounded-lg transition-colors"
                            title="Edit Driver Profile"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDriver(driver)}
                            className="p-1.5 bg-slate-100 hover:bg-rose-100 hover:text-rose-700 text-slate-600 rounded-lg transition-colors"
                            title="Delete / Deactivate Driver"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={UserCheck}
          title="No drivers registered"
          description="Click 'Add Driver' to register your first professional chauffeur."
          actionText="Add Driver"
          onAction={handleOpenAdd}
        />
      )}

      {/* Driver Add/Edit Modal */}
      <DriverFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setSelectedDriver(null);
        }}
        driver={selectedDriver}
        onSaved={fetchDrivers}
      />

      {/* Driver Active Trip Modal */}
      <DriverTripModal
        isOpen={tripModalOpen}
        onClose={() => {
          setTripModalOpen(false);
          setTripDriverId(null);
        }}
        driverId={tripDriverId}
        onViewBooking={(bookingId) => {
          navigate(`/admin/bookings?search=${bookingId}`);
        }}
      />

      {/* Driver Upcoming Schedule Modal */}
      <Modal
        isOpen={Boolean(scheduleDriver)}
        onClose={() => setScheduleDriver(null)}
        title={`Upcoming Schedule • ${scheduleDriver?.driver_name || ''}`}
        maxWidth="max-w-lg"
      >
        {scheduleDriver && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-bold text-slate-800">
              {scheduleDriver.driver_name} • {scheduleDriver.phone}
            </div>
            {scheduleDriver.upcoming_bookings?.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {scheduleDriver.upcoming_bookings.map((b) => (
                  <div key={b.booking_id} className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>#JT{b.booking_id} • {b.customer_name}</span>
                      <span className="text-amber-800">{b.vehicle_number || b.trip_type}</span>
                    </div>
                    <div className="text-slate-700">
                      {formatDate(b.booking_date)} {formatTime(b.booking_time)}
                      {b.trip_type === 'Round Trip' && b.end_date
                        ? ` → ${formatDate(b.end_date)} ${b.return_time ? formatTime(b.return_time) : ''}`
                        : ''}
                    </div>
                    <div className="text-slate-500">
                      {b.pickup_location} → {b.drop_location}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-semibold">
                No upcoming confirmed trips. Driver is completely free.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
