import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Car as CarIcon,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Eye,
  AlertCircle,
  Layers,
  ChevronDown,
  ChevronUp,
  Hash,
  Users,
  Calendar,
  Clock
} from 'lucide-react';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import CategoryFormModal from '../../components/admin/CategoryFormModal';
import AddCarToCategoryModal from '../../components/admin/AddCarToCategoryModal';
import { TableSkeleton, EmptyState } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl, formatCurrency, formatDate, formatTime } from '../../utils/formatters';

export default function AdminCarsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { error: toastError, success: toastSuccess } = useToast();

  const [activeTab, setActiveTab] = useState('categories'); // 'categories' | 'all-cars'
  const [categories, setCategories] = useState([]);
  const [allTaxis, setAllTaxis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [expandedCategories, setExpandedCategories] = useState({});

  // Modals state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [carModalOpen, setCarModalOpen] = useState(false);
  const [targetCategoryForCar, setTargetCategoryForCar] = useState(null);
  const [selectedCar, setSelectedCar] = useState(null);

  // Date & Time Availability Filter + Upcoming Schedule Modal
  const [checkDate, setCheckDate] = useState('');
  const [checkStartTime, setCheckStartTime] = useState('');
  const [checkEndTime, setCheckEndTime] = useState('');
  const [scheduleCar, setScheduleCar] = useState(null);

  const loadData = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const taxiParams = { include_schedule: 'true' };
      if (checkDate) {
        taxiParams.start_date = checkDate;
        if (checkStartTime) taxiParams.start_time = `${checkStartTime}:00`;
        if (checkEndTime) taxiParams.end_time = `${checkEndTime}:00`;
      }

      const [catRes, taxiRes] = await Promise.all([
        api.get('/categories', { params: { include_cars: 'true' } }),
        api.get('/taxis', { params: taxiParams })
      ]);

      const taxiList = taxiRes.data && taxiRes.data.success ? taxiRes.data.data.taxis || [] : [];
      setAllTaxis(taxiList);

      if (catRes.data && catRes.data.success) {
        const taxiMap = new Map(taxiList.map((t) => [t.taxi_id, t]));
        const catList = (catRes.data.data.categories || []).map((c) => ({
          ...c,
          cars: (c.cars || []).map((car) => ({
            ...car,
            ...(taxiMap.get(car.taxi_id) || {})
          }))
        }));
        setCategories(catList);
        const exp = {};
        catList.forEach((c) => { exp[c.category_id] = true; });
        setExpandedCategories(exp);
      }
    } catch (err) {
      console.error('Failed to load vehicle fleet:', err);
      toastError(err.message || 'Failed to load fleet data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [checkDate, checkStartTime, checkEndTime]);

  const toggleCategoryExpand = (catId) => {
    setExpandedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // Open Create Category Modal
  const handleOpenCreateCategory = () => {
    setSelectedCategory(null);
    setCategoryModalOpen(true);
  };

  // Open Edit Category Modal
  const handleOpenEditCategory = (cat) => {
    setSelectedCategory(cat);
    setCategoryModalOpen(true);
  };

  // Open Add Car to specific Category
  const handleOpenAddCar = (cat = null) => {
    setSelectedCar(null);
    setTargetCategoryForCar(cat);
    setCarModalOpen(true);
  };

  // Open Edit Car Modal
  const handleOpenEditCar = (car) => {
    setSelectedCar(car);
    const cat = categories.find((c) => c.category_id === car.category_id) || null;
    setTargetCategoryForCar(cat);
    setCarModalOpen(true);
  };

  // Toggle Category Active/Inactive
  const handleToggleCategoryStatus = async (cat) => {
    const newStatus = cat.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await api.patch(`/categories/${cat.category_id}/status`, { status: newStatus });
      if (res.data && res.data.success) {
        toastSuccess(`Category '${cat.category_name}' marked as ${newStatus}`);
        loadData();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update category status');
    }
  };

  // Toggle Physical Car Availability
  const handleToggleCarAvailability = async (car) => {
    const newAvail = car.availability === 'Available' ? 'Unavailable' : 'Available';
    try {
      const res = await api.patch(`/taxis/${car.taxi_id}/availability`, { availability: newAvail });
      if (res.data && res.data.success) {
        toastSuccess(`Car ${car.vehicle_number} availability set to ${newAvail}`);
        loadData();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update availability');
    }
  };

  // Toggle Physical Car Status (Active/Inactive)
  const handleToggleCarStatus = async (car) => {
    const newStatus = car.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await api.patch(`/taxis/${car.taxi_id}/status`, { status: newStatus });
      if (res.data && res.data.success) {
        toastSuccess(`Car ${car.vehicle_number} marked as ${newStatus}`);
        loadData();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update status');
    }
  };

  // Delete Physical Car
  const handleDeleteCar = async (car) => {
    if (window.confirm(`Are you sure you want to remove physical car '${car.vehicle_number}'?`)) {
      try {
        const res = await api.delete(`/taxis/${car.taxi_id}`);
        if (res.data && res.data.success) {
          toastSuccess(res.data.message || 'Car removed successfully');
          loadData();
        }
      } catch (err) {
        toastError(err.message || 'Failed to delete car');
      }
    }
  };

  // Filter categories based on search and status
  const filteredCategories = categories.filter((cat) => {
    const matchesSearch =
      (cat.category_name && cat.category_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.brand && cat.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.model && cat.model.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cat.cars && cat.cars.some((c) => c.vehicle_number && c.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase())));

    const matchesStatus = statusFilter === 'All' || cat.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Filter flat cars list
  const filteredTaxis = allTaxis.filter((t) => {
    const matchesSearch =
      (t.taxi_name && t.taxi_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.vehicle_number && t.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.brand && t.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.model && t.model.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.category_name && t.category_name.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Vehicle Fleet &amp; Category Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage category-based vehicle fleet, rates, and individual physical car registrations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>

          <button
            onClick={() => handleOpenAddCar(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
          >
            <CarIcon className="w-3.5 h-3.5" /> + Add Physical Car
          </button>

          <button
            onClick={handleOpenCreateCategory}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl shadow-md transition-all"
          >
            <Plus className="w-4 h-4" /> + Create Category
          </button>
        </div>
      </div>

      {/* Tabs and Search / Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <button
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
              activeTab === 'categories'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" /> Categories &amp; Fleets ({categories.length})
          </button>

          <button
            onClick={() => setActiveTab('all-cars')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
              activeTab === 'all-cars'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <CarIcon className="w-4 h-4" /> All Physical Cars ({allTaxis.length})
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={activeTab === 'categories' ? "Search category, model, reg no..." : "Search reg no, model, category..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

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

      {/* TAB 1: Categories & Physical Cars Grouped */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : filteredCategories.length > 0 ? (
            filteredCategories.map((cat) => {
              const img = getImageUrl(cat.image);
              const isExpanded = !!expandedCategories[cat.category_id];
              const cars = cat.cars || [];

              return (
                <div
                  key={cat.category_id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  {/* Category Header Row */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
                    <div className="flex items-center gap-4">
                      {/* Category Thumbnail */}
                      <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0 flex items-center justify-center">
                        {img ? (
                          <img src={img} alt={cat.category_name} className="w-full h-full object-cover" />
                        ) : (
                          <CarIcon className="w-6 h-6 text-slate-400" />
                        )}
                      </div>

                      {/* Details */}
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                            {cat.category_name}
                          </h3>
                          <Badge
                            variant={cat.status === 'Active' ? 'success' : 'neutral'}
                            className="text-[10px]"
                          >
                            {cat.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-500 font-medium mt-0.5 flex flex-wrap items-center gap-3">
                          <span>{cat.brand} {cat.model} {cat.variant ? `(${cat.variant})` : ''}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-400" /> {cat.seats} Seats</span>
                          <span>•</span>
                          <span className="font-extrabold text-slate-800">₹{Number(cat.price_per_km).toFixed(2)}/km</span>
                        </div>
                      </div>
                    </div>

                    {/* Stats & Actions */}
                    <div className="flex flex-wrap items-center gap-2.5 justify-start md:justify-end">
                      <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-bold">
                        {cars.length} Physical {cars.length === 1 ? 'Car' : 'Cars'}
                      </div>

                      <button
                        onClick={() => handleToggleCategoryStatus(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                          cat.status === 'Active'
                            ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {cat.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>

                      <button
                        onClick={() => handleOpenAddCar(cat)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Car
                      </button>

                      <button
                        onClick={() => handleOpenEditCategory(cat)}
                        className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
                        title="Edit Category Details"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => toggleCategoryExpand(cat.category_id)}
                        className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors flex items-center gap-1 text-xs font-bold px-2.5"
                      >
                        <span>{isExpanded ? 'Hide Cars' : 'View Cars'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Physical Cars Table */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 p-4 bg-white">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3 flex items-center justify-between">
                        <span>Physical Vehicles Registered Under {cat.category_name}</span>
                        <span className="text-[11px] font-normal text-slate-500 lowercase">
                          (customer sees only 1 representative card for this category)
                        </span>
                      </div>

                      {cars.length > 0 ? (
                        <div className="overflow-x-auto border border-slate-100 rounded-xl">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                              <tr>
                                <th className="py-2.5 px-3">Vehicle Number</th>
                                <th className="py-2.5 px-3">Label</th>
                                <th className="py-2.5 px-3">Availability</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {cars.map((car) => (
                                <tr key={car.taxi_id} className="hover:bg-slate-50/60 transition-colors">
                                  {/* Registration Number */}
                                  <td className="py-2.5 px-3 font-mono font-extrabold text-slate-900 text-sm">
                                    {car.vehicle_number}
                                  </td>

                                  {/* Label */}
                                  <td className="py-2.5 px-3 text-slate-600 font-medium">
                                    {car.taxi_name}
                                  </td>

                                  {/* Date-wise Availability & Conflicts */}
                                  <td className="py-2.5 px-3">
                                    {checkDate ? (
                                      <div className="space-y-1">
                                        <span
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                            car.is_available_for_dates
                                              ? 'bg-emerald-50 text-emerald-700'
                                              : 'bg-rose-50 text-rose-700'
                                          }`}
                                        >
                                          {car.is_available_for_dates ? (
                                            <><CheckCircle className="w-3 h-3" /> Available on {formatDate(checkDate)}</>
                                          ) : (
                                            <><XCircle className="w-3 h-3" /> Booked on {formatDate(checkDate)}</>
                                          )}
                                        </span>
                                        {car.conflicting_bookings?.map((cb) => (
                                          <div key={cb.booking_id} className="text-[10px] text-rose-700 font-medium">
                                            #JT{cb.booking_id}: {formatDate(cb.booking_date)} {formatTime(cb.booking_time)}
                                            {cb.trip_type === 'Round Trip' && cb.end_date ? ` → ${formatDate(cb.end_date)}` : ''}
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold ${car.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                                          {car.status === 'Active' ? 'Active' : 'Inactive'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => setScheduleCar(car)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition-colors"
                                        >
                                          <Calendar className="w-3 h-3" /> Schedule ({car.upcoming_bookings?.length || 0})
                                        </button>
                                      </div>
                                    )}
                                  </td>

                                  {/* Status Toggle */}
                                  <td className="py-2.5 px-3">
                                    <button
                                      onClick={() => handleToggleCarStatus(car)}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                        car.status === 'Active'
                                          ? 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      }`}
                                    >
                                      {car.status}
                                    </button>
                                  </td>

                                  {/* Actions */}
                                  <td className="py-2.5 px-3 text-right space-x-1">
                                    <button
                                      onClick={() => handleOpenEditCar(car)}
                                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                                      title="Edit Registration Number"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCar(car)}
                                      className="p-1 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors"
                                      title="Delete or Deactivate Car"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500">
                          No physical cars added yet under this category.{' '}
                          <button
                            onClick={() => handleOpenAddCar(cat)}
                            className="font-bold text-amber-600 hover:underline ml-1"
                          >
                            + Add first car now
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <EmptyState
              icon={CarIcon}
              title="No categories found"
              description="Create your first vehicle category to group physical cars under it."
              actionText="+ Create Category"
              onAction={handleOpenCreateCategory}
            />
          )}
        </div>
      )}

      {/* TAB 2: All Physical Cars Flat Table */}
      {activeTab === 'all-cars' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <TableSkeleton rows={8} cols={7} />
          ) : filteredTaxis.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">Photo</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Registration No</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Rate / KM</th>
                    <th className="py-3 px-4">Availability</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTaxis.map((taxi) => {
                    const img = getImageUrl(taxi.image);
                    return (
                      <tr key={taxi.taxi_id} className="hover:bg-slate-50/60 transition-colors">
                        {/* Photo */}
                        <td className="py-3 px-4">
                          <div className="w-12 h-9 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                            {img ? (
                              <img src={img} alt={taxi.taxi_name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-600 font-bold text-[10px]">
                                {taxi.brand}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-900">{taxi.category_name || taxi.taxi_name}</div>
                          <div className="text-[11px] text-slate-500">{taxi.brand} {taxi.model}</div>
                        </td>

                        {/* Registration Number */}
                        <td className="py-3 px-4 font-mono font-black text-slate-800 text-sm">
                          {taxi.vehicle_number}
                        </td>

                        {/* Seats */}
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          {taxi.seats} Seats
                        </td>

                        {/* Rate / KM */}
                        <td className="py-3 px-4 font-black text-slate-900">
                          ₹{Number(taxi.price_per_km).toFixed(2)}/km
                        </td>

                        {/* Availability */}
                        <td className="py-3 px-4">
                          {checkDate ? (
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                                  taxi.is_available_for_dates
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {taxi.is_available_for_dates ? (
                                  <><CheckCircle className="w-3 h-3" /> Available</>
                                ) : (
                                  <><XCircle className="w-3 h-3" /> Booked</>
                                )}
                              </span>
                              {taxi.conflicting_bookings?.map((cb) => (
                                <div key={cb.booking_id} className="text-[10px] text-rose-700 font-medium">
                                  #JT{cb.booking_id}: {formatDate(cb.booking_date)} {formatTime(cb.booking_time)}
                                  {cb.trip_type === 'Round Trip' && cb.end_date ? ` → ${formatDate(cb.end_date)}` : ''}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setScheduleCar(taxi)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition-colors"
                            >
                              <Calendar className="w-3 h-3" /> Schedule ({taxi.upcoming_bookings?.length || 0})
                            </button>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4">
                          <button
                            onClick={() => handleToggleCarStatus(taxi)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                              taxi.status === 'Active'
                                ? 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {taxi.status}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right space-x-1">
                          <button
                            onClick={() => handleOpenEditCar(taxi)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                            title="Edit Vehicle"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCar(taxi)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors"
                            title="Delete Vehicle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={CarIcon}
              title="No vehicles found"
              description="Add vehicles to your fleet to start receiving bookings."
              actionText="+ Add Physical Car"
              onAction={() => handleOpenAddCar(null)}
            />
          )}
        </div>
      )}

      {/* Modal: Category Create / Edit */}
      <CategoryFormModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        category={selectedCategory}
        categories={categories}
        onSaved={loadData}
      />

      {/* Modal: Physical Car Add / Edit */}
      <AddCarToCategoryModal
        isOpen={carModalOpen}
        onClose={() => setCarModalOpen(false)}
        category={targetCategoryForCar}
        car={selectedCar}
        categories={categories}
        onSaved={loadData}
      />

      {/* Modal: Upcoming Booking Schedule for Car */}
      <Modal
        isOpen={Boolean(scheduleCar)}
        onClose={() => setScheduleCar(null)}
        title={`Upcoming Schedule • ${scheduleCar?.vehicle_number || ''}`}
        maxWidth="max-w-lg"
      >
        {scheduleCar && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-bold text-slate-800">
              {scheduleCar.category_name || scheduleCar.taxi_name} ({scheduleCar.vehicle_number})
            </div>
            {scheduleCar.upcoming_bookings?.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {scheduleCar.upcoming_bookings.map((b) => (
                  <div key={b.booking_id} className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>#JT{b.booking_id} • {b.customer_name}</span>
                      <span className="text-amber-800">{b.trip_type}</span>
                    </div>
                    <div className="text-slate-700">
                      {formatDate(b.booking_date)} {formatTime(b.booking_time)}
                      {b.trip_type === 'Round Trip' && b.end_date
                        ? ` → ${formatDate(b.end_date)} ${b.return_time ? formatTime(b.return_time) : ''}`
                        : ''}
                    </div>
                    <div className="text-slate-500">
                      {b.pickup_location} → {b.drop_location} {b.driver_name ? `• Driver: ${b.driver_name}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-semibold">
                No upcoming confirmed bookings. This vehicle is completely free.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
