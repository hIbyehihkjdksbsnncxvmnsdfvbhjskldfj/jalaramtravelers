import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Car,
  UserCheck,
  MessageSquare,
  TrendingUp,
  RefreshCw,
  Plus,
  ArrowRight,
  Eye,
  Phone,
  AlertCircle
} from 'lucide-react';
import StatCard from '../../components/admin/StatCard';
import Badge from '../../components/common/Badge';
import { StatSkeleton } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';

export default function AdminDashboardPage() {
  const { error: toastError } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const res = await api.get('/dashboard/stats');
      if (res.data && res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
      toastError(err.message || 'Could not load statistics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Dashboard Overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time operations, fleet availability, driver allocation, and booking stats.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchStats(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh Data
          </button>

          <Link
            to="/admin/bookings"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl shadow-md transition-all"
          >
            Manage Bookings <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {loading ? (
        <StatSkeleton count={4} />
      ) : stats ? (
        <div className="space-y-8">
          {/* Main Key Metrics - Clickable Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Bookings"
              value={stats.bookings.total}
              subtitle={`${stats.bookings.pending} pending confirmation`}
              icon={CalendarCheck}
              color="amber"
              to="/admin/bookings"
              actionText="Manage All Bookings"
            />
            <StatCard
              title="Pending Bookings"
              value={stats.bookings.pending}
              subtitle="Requires driver assignment"
              icon={Clock}
              color={stats.bookings.pending > 0 ? 'rose' : 'slate'}
              to="/admin/bookings?status=Pending"
              actionText="Review Pending"
            />
            <StatCard
              title="Available Taxis"
              value={`${stats.taxis.available} / ${stats.taxis.active}`}
              subtitle={`${stats.taxis.unavailable} currently on trips`}
              icon={Car}
              color="emerald"
              to="/admin/cars"
              actionText="Fleet Management"
            />
            <StatCard
              title="Available Drivers"
              value={`${stats.drivers.available} / ${stats.drivers.active}`}
              subtitle={`${stats.drivers.unavailable} on active duty`}
              icon={UserCheck}
              color="sky"
              to="/admin/drivers"
              actionText="Driver Roster"
            />
          </div>

          {/* Secondary Breakdown Cards - Clickable Quick Filters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <Link
              to="/admin/bookings?status=Confirmed"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-sky-300 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to view Confirmed bookings"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-sky-600 transition-colors">
                  Confirmed
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-sky-600">{stats.bookings.confirmed}</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">Bookings</span>
            </Link>

            <Link
              to="/admin/bookings?status=Completed"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to view Completed bookings"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-emerald-600 transition-colors">
                  Completed
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-emerald-600">{stats.bookings.completed}</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">Trips</span>
            </Link>

            <Link
              to="/admin/bookings?status=Rejected"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-rose-300 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to view Rejected bookings"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-rose-600 transition-colors">
                  Rejected
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-rose-600">{stats.bookings.rejected}</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">Bookings</span>
            </Link>

            <Link
              to="/admin/bookings?status=Cancelled"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-400 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to view Cancelled bookings"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-slate-700 transition-colors">
                  Cancelled
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-slate-600">{stats.bookings.cancelled}</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">Bookings</span>
            </Link>

            <Link
              to="/admin/cars"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to manage total fleet"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-amber-600 transition-colors">
                  Total Fleet
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-slate-900">{stats.taxis.total} Vehicles</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">{stats.taxis.available} Available</span>
            </Link>

            <Link
              to="/admin/contact?status=New"
              className="group bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer"
              title="Click to view new customer inquiries"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase font-bold text-slate-400 group-hover:text-amber-600 transition-colors">
                  New Messages
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <span className="text-xl font-black text-amber-600">{stats.messages.new} New</span>
              <span className="text-[10px] text-slate-400 font-medium mt-1">{stats.messages.total} Total</span>
            </Link>
          </div>

          {/* Recent Bookings & Messages Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Recent Bookings (8 cols) */}
            <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-amber-500" />
                  <h3 className="text-base font-bold text-slate-900">Recent Customer Bookings</h3>
                </div>
                <Link
                  to="/admin/bookings"
                  className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1"
                >
                  View All Bookings <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {stats.recentBookings.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No recent bookings recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                        <th className="pb-3 pr-2">ID</th>
                        <th className="pb-3 px-2">Customer</th>
                        <th className="pb-3 px-2">Route</th>
                        <th className="pb-3 px-2">Taxi</th>
                        <th className="pb-3 px-2">Fare</th>
                        <th className="pb-3 px-2">Status</th>
                        <th className="pb-3 px-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.recentBookings.map((b) => (
                        <tr
                          key={b.booking_id}
                          onClick={() => navigate(`/admin/bookings?search=${b.booking_id}`)}
                          className="hover:bg-amber-50/70 transition-colors cursor-pointer group"
                          title={`Click to open booking #JT${b.booking_id}`}
                        >
                          <td className="py-3.5 pr-2 font-mono font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                            #JT{b.booking_id}
                          </td>
                          <td className="py-3.5 px-2 font-semibold text-slate-800">
                            <div className="group-hover:text-slate-950">{b.customer_name}</div>
                            <div className="text-[10px] text-slate-400 font-normal">{b.phone}</div>
                          </td>
                          <td className="py-3.5 px-2 text-slate-600 max-w-[150px] truncate">
                            {b.pickup_location} → {b.drop_location}
                          </td>
                          <td className="py-3.5 px-2 text-slate-700">
                            {b.taxi_name || 'N/A'}
                          </td>
                          <td className="py-3.5 px-2 font-bold text-slate-900">
                            {Number(b.total_amount) > 0 ? formatCurrency(b.total_amount) : <span className="text-slate-500 font-medium">Per-KM Tariff</span>}
                          </td>
                          <td className="py-3.5 px-2">
                            <Badge status={b.status} />
                          </td>
                          <td className="py-3.5 px-2 text-right">
                            <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {b.phone && (
                                <a
                                  href={`https://wa.me/91${b.phone.replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                                  title="Chat with Customer on WhatsApp"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <Link
                                to={`/admin/bookings?search=${b.booking_id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 group-hover:bg-amber-500 group-hover:text-slate-950 font-bold text-[11px] rounded-lg text-slate-700 transition-colors"
                                title="Manage Booking"
                              >
                                <span>Manage</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick Actions & Recent Messages (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Quick Actions */}
              <div className="bg-white text-slate-900 rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-amber-700 uppercase tracking-wider">
                  Quick Actions
                </h3>
                <div className="space-y-2">
                  <Link
                    to="/admin/bookings?status=Pending"
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-amber-50/50 border border-slate-200 text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>View Pending Approvals</span>
                    <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[10px]">
                      {stats.bookings.pending}
                    </span>
                  </Link>
                  <Link
                    to="/admin/cars"
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-amber-50/50 border border-slate-200 text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>Add / Manage Fleet Cars</span>
                    <Car className="w-4 h-4 text-slate-500" />
                  </Link>
                  <Link
                    to="/admin/drivers"
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-amber-50/50 border border-slate-200 text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>Register / Manage Drivers</span>
                    <UserCheck className="w-4 h-4 text-slate-500" />
                  </Link>
                </div>
              </div>

              {/* Recent Inquiries */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-amber-500" /> Latest Inquiries
                  </h4>
                  <Link to="/admin/contact" className="text-xs font-bold text-amber-600 hover:underline">
                    View All
                  </Link>
                </div>

                {stats.recentMessages.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">No messages yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {stats.recentMessages.slice(0, 3).map((m) => (
                      <Link
                        key={m.message_id}
                        to={`/admin/contact?search=${encodeURIComponent(m.phone || m.name)}`}
                        className="block p-3 bg-slate-50 hover:bg-amber-50/70 hover:border-amber-200 rounded-xl border border-slate-100 text-xs space-y-1 transition-all group cursor-pointer"
                        title="Click to view & respond to this inquiry"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 group-hover:text-amber-800 transition-colors flex items-center gap-1.5">
                            {m.name}
                            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all text-amber-600" />
                          </span>
                          <Badge status={m.status} />
                        </div>
                        <p className="text-slate-500 group-hover:text-slate-700 line-clamp-1 text-[11px]">{m.message}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
