import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  MessageCircle,
  RefreshCw,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  AlertCircle
} from 'lucide-react';
import Badge from '../../components/common/Badge';
import DriverAssignModal from '../../components/admin/DriverAssignModal';
import BookingActionModal from '../../components/admin/BookingActionModal';
import ReassignCarModal from '../../components/admin/ReassignCarModal';
import { TableSkeleton, EmptyState } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatTime, formatCurrency, formatRatePerKm } from '../../utils/formatters';
import { Car as CarIcon } from 'lucide-react';

export default function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { error: toastError, success: toastSuccess } = useToast();

  const urlStatus = searchParams.get('status') || 'All';
  const urlSearch = searchParams.get('search') || '';

  // Bookings list state
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters state
  const [statusFilter, setStatusFilter] = useState(urlStatus);
  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [dateFilter, setDateFilter] = useState('');

  // Modals state
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [driverAssignOpen, setDriverAssignOpen] = useState(false);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [actionType, setActionType] = useState('details'); // 'details' | 'reject' | 'complete' | 'cancel'

  const fetchBookings = async (page = 1, isManual = false, overrideFilters = {}) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const currentStatus = overrideFilters.status !== undefined ? overrideFilters.status : statusFilter;
      const currentSearch = overrideFilters.search !== undefined ? overrideFilters.search : searchTerm;
      const currentDate = overrideFilters.date !== undefined ? overrideFilters.date : dateFilter;

      const params = {
        page,
        limit: 10,
        status: currentStatus,
        search: currentSearch.trim(),
        date: currentDate
      };

      const res = await api.get('/bookings', { params });
      if (res.data && res.data.success) {
        setBookings(res.data.data.bookings || []);
        setPagination(res.data.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error('Failed to fetch bookings:', err);
      toastError(err.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Sync and fetch whenever URL parameters or date filter change
  useEffect(() => {
    const currentUrlStatus = searchParams.get('status') || 'All';
    const currentUrlSearch = searchParams.get('search') || '';
    setStatusFilter(currentUrlStatus);
    setSearchTerm(currentUrlSearch);
    fetchBookings(1, false, { status: currentUrlStatus, search: currentUrlSearch });
  }, [searchParams, dateFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchBookings(1);
  };

  // Open Driver Assign modal
  const handleOpenAssign = (booking) => {
    setSelectedBooking(booking);
    setDriverAssignOpen(true);
  };

  // Open Reassign Car Modal
  const handleOpenReassign = (booking) => {
    setSelectedBooking(booking);
    setReassignModalOpen(true);
  };

  // Open Action Modal (Details, Reject, Complete, Cancel)
  const handleOpenAction = (booking, type) => {
    setSelectedBooking(booking);
    setActionType(type);
    setActionModalOpen(true);
  };

  const statusOptions = ['All', 'Pending', 'Confirmed', 'Completed', 'Rejected', 'Cancelled'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Booking Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review incoming ride requests, assign available drivers, confirm or complete trips.
          </p>
        </div>

        <button
          onClick={() => fetchBookings(pagination.page, true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {statusOptions.map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setSearchParams(st === 'All' ? {} : { status: st });
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                statusFilter === st
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Search & Date Filter Form */}
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by ID, customer name, phone, pickup, vehicle number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="sm:col-span-4 relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="sm:col-span-2 flex gap-2">
            <button
              type="submit"
              className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm"
            >
              Search
            </button>
            {(searchTerm || dateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setDateFilter('');
                  fetchBookings(1);
                }}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Bookings Table View */}
      {loading ? (
        <TableSkeleton rows={8} cols={7} />
      ) : bookings.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Booking ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Date & Time</th>
                  <th className="py-3.5 px-4">Route</th>
                  <th className="py-3.5 px-4">Vehicle & Driver</th>
                  <th className="py-3.5 px-4">Rate / KM</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Booking ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      #JT{b.booking_id}
                    </td>

                    {/* Customer */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{b.customer_name}</div>
                      <div className="text-slate-500 font-mono text-[11px]">{b.phone}</div>
                    </td>

                    {/* Date & Time */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70 mb-1">
                        {b.trip_type || 'One Way'}
                      </div>
                      <div className="font-medium text-slate-800">
                        Pickup: {formatDate(b.booking_date)} • {formatTime(b.booking_time)}
                      </div>
                      {b.trip_type === 'Round Trip' && (b.end_date || b.return_time) && (
                        <div className="text-slate-500 text-[11px] mt-0.5">
                          Return: {b.end_date ? formatDate(b.end_date) : formatDate(b.booking_date)}
                          {b.return_time ? ` • ${formatTime(b.return_time)}` : ''}
                        </div>
                      )}
                    </td>

                    {/* Route */}
                    <td className="py-3.5 px-4 max-w-[200px]">
                      <div className="truncate text-slate-800 font-medium" title={b.pickup_location}>
                        From: {b.pickup_location}
                      </div>
                      <div className="truncate text-slate-500 text-[11px]" title={b.drop_location}>
                        To: {b.drop_location}
                      </div>
                    </td>

                    {/* Vehicle & Driver */}
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900">{b.category_name || b.taxi_name}</div>
                      <div className="font-mono text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Reg:</span>
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-900">{b.vehicle_number}</span>
                      </div>
                      <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                        {b.driver_name ? `Driver: ${b.driver_name}` : 'Driver unassigned'}
                      </div>
                    </td>

                    {/* Rate / KM */}
                    <td className="py-3.5 px-4 font-extrabold text-slate-900 whitespace-nowrap">
                      <div>
                        {formatRatePerKm(b.rate_per_km ?? b.price_per_km) || (
                          <span className="text-slate-400 font-normal italic">Rate not available</span>
                        )}
                      </div>
                      {b.status === 'Completed' && Number(b.total_amount) > 0 && (
                        <div className="text-[11px] font-black text-emerald-700 mt-0.5">
                          Total: {formatCurrency(b.total_amount)}
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <Badge status={b.status} />
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* If Pending: Confirm & Reject buttons */}
                        {b.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAssign(b)}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] rounded-lg shadow-sm transition-colors flex items-center gap-1"
                              title="Assign available driver and confirm"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenAction(b, 'reject')}
                              className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] rounded-lg shadow-sm transition-colors flex items-center gap-1"
                              title="Reject booking with reason"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        )}

                        {/* If Confirmed: Complete & Cancel buttons */}
                        {b.status === 'Confirmed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAction(b, 'complete')}
                              className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] rounded-lg transition-colors"
                              title="Mark trip completed"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenAction(b, 'cancel')}
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] rounded-lg transition-colors"
                              title="Cancel confirmed booking"
                            >
                              Cancel
                            </button>
                          </>
                        )}

                        {/* If Pending or Confirmed: Reassign Physical Car button */}
                        {(b.status === 'Pending' || b.status === 'Confirmed') && (
                          <button
                            type="button"
                            onClick={() => handleOpenReassign(b)}
                            className="px-2 py-1.5 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-bold"
                            title="Assign or change physical car from category"
                          >
                            <CarIcon className="w-3.5 h-3.5 text-amber-600" />
                            <span>Car</span>
                          </button>
                        )}

                        {/* View Details modal */}
                        <button
                          type="button"
                          onClick={() => handleOpenAction(b, 'details')}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                          title="View Full Booking Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Showing <strong>{(pagination.page - 1) * pagination.limit + 1}</strong> -{' '}
                <strong>{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> of{' '}
                <strong>{pagination.total}</strong> bookings
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => fetchBookings(pagination.page - 1)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="font-bold text-slate-800">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchBookings(pagination.page + 1)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title="No bookings found"
          description="There are no bookings matching the selected status filter or search parameters."
          actionText="Clear Filters"
          onAction={() => {
            setStatusFilter('All');
            setSearchTerm('');
            setDateFilter('');
            fetchBookings(1);
          }}
        />
      )}

      {/* Driver Assignment Modal */}
      <DriverAssignModal
        isOpen={driverAssignOpen}
        onClose={() => {
          setDriverAssignOpen(false);
          setSelectedBooking(null);
        }}
        booking={selectedBooking}
        onConfirmed={() => fetchBookings(pagination.page)}
      />

      {/* Action / Details Modal */}
      <BookingActionModal
        isOpen={actionModalOpen}
        onClose={() => {
          setActionModalOpen(false);
          setSelectedBooking(null);
        }}
        booking={selectedBooking}
        actionType={actionType}
        onActionCompleted={() => fetchBookings(pagination.page)}
      />

      {/* Reassign Vehicle Modal */}
      <ReassignCarModal
        isOpen={reassignModalOpen}
        onClose={() => {
          setReassignModalOpen(false);
          setSelectedBooking(null);
        }}
        booking={selectedBooking}
        onReassigned={() => fetchBookings(pagination.page)}
      />
    </div>
  );
}
