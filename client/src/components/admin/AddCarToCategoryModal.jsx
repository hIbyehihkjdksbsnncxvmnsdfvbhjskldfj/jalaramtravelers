import React, { useState, useEffect } from 'react';
import { Car, Hash, Upload, X } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl } from '../../utils/formatters';

export default function AddCarToCategoryModal({ isOpen, onClose, category, car, categories = [], onSaved }) {
  const { error: toastError, success: toastSuccess } = useToast();
  const isEditing = !!car;

  const [formData, setFormData] = useState({
    category_id: '',
    vehicle_number: '',
    taxi_name: '',
    availability: 'Available',
    status: 'Active'
  });

  const [carPhotoFile, setCarPhotoFile] = useState(null);
  const [carPhotoPreview, setCarPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (car) {
      setFormData({
        category_id: String(car.category_id || category?.category_id || categories[0]?.category_id || ''),
        vehicle_number: car.vehicle_number || '',
        taxi_name: car.taxi_name || '',
        availability: car.availability || 'Available',
        status: car.status || 'Active'
      });
      setCarPhotoPreview(car.image ? getImageUrl(car.image) : '');
    } else {
      const initialCatId = category?.category_id || (categories.length > 0 ? categories[0].category_id : '');
      setFormData({
        category_id: String(initialCatId || ''),
        vehicle_number: '',
        taxi_name: '',
        availability: 'Available',
        status: 'Active'
      });
      setCarPhotoPreview('');
    }
    setCarPhotoFile(null);
    setFormErrors({});
  }, [car, category, categories, isOpen]);

  const activeCategory = categories.find((c) => String(c.category_id) === String(formData.category_id)) || category;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.type)) {
        toastError('Only JPG, JPEG, PNG, or WEBP images are permitted');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toastError('Photo size cannot exceed 5MB');
        return;
      }
      setCarPhotoFile(file);
      setCarPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleClearPhoto = () => {
    setCarPhotoFile(null);
    setCarPhotoPreview('');
  };

  const validate = () => {
    const errors = {};
    if (!formData.category_id) errors.category_id = 'Please select a vehicle category';
    if (!formData.vehicle_number.trim()) {
      errors.vehicle_number = 'Registration number is required (e.g. GJ 03 AB 1001)';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toastError('Please fill in required fields.');
      return;
    }

    try {
      setSubmitting(true);
      const targetCatId = formData.category_id;
      const cleanReg = formData.vehicle_number.trim().toUpperCase();

      let res;
      if (carPhotoFile) {
        const data = new FormData();
        data.append('category_id', targetCatId);
        data.append('vehicle_number', cleanReg);
        if (formData.taxi_name) data.append('taxi_name', formData.taxi_name.trim());
        data.append('availability', formData.availability);
        data.append('status', formData.status);
        data.append('image', carPhotoFile);

        if (isEditing) {
          res = await api.put(`/taxis/${car.taxi_id}`, data, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        } else {
          res = await api.post(`/categories/${targetCatId}/cars`, data, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        }
      } else {
        const payload = {
          category_id: targetCatId,
          vehicle_number: cleanReg,
          taxi_name: formData.taxi_name.trim(),
          availability: formData.availability,
          status: formData.status
        };

        if (isEditing) {
          res = await api.put(`/taxis/${car.taxi_id}`, payload);
        } else {
          res = await api.post(`/categories/${targetCatId}/cars`, payload);
        }
      }

      if (res.data && res.data.success) {
        toastSuccess(`Physical car '${cleanReg}' ${isEditing ? 'updated' : 'added'} successfully!`);
        if (onSaved) onSaved(res.data.data.car || res.data.data.taxi);
        onClose();
      }
    } catch (err) {
      console.error('Save car error:', err);
      toastError(err.message || 'Failed to save physical car');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Physical Car: ${car.vehicle_number}` : 'Add Physical Car'}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Vehicle Category Dropdown (Required) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Vehicle Category *
          </label>
          <select
            name="category_id"
            value={formData.category_id}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold text-slate-900"
          >
            <option value="" disabled>-- Select a Vehicle Category --</option>
            {categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name} – {c.seats} Seats – ₹{Number(c.price_per_km).toFixed(2)}/km
              </option>
            ))}
          </select>
          {formErrors.category_id && <p className="text-xs text-rose-600 mt-1">{formErrors.category_id}</p>}
        </div>

        {/* 2. Automatically Inherited Category Details Banner */}
        {activeCategory && (
          <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-2xl flex items-center gap-3">
            <div className="w-16 h-14 rounded-xl bg-[#0F1D2F] border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
              {activeCategory.image ? (
                <img
                  src={getImageUrl(activeCategory.image)}
                  alt={activeCategory.category_name}
                  className="w-full h-full object-contain p-1"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <Car className="w-7 h-7 text-amber-400" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900 truncate">
                  {activeCategory.category_name}
                </span>
                <span className="text-xs font-black text-amber-700">
                  ₹{Number(activeCategory.price_per_km).toFixed(2)}/km
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {activeCategory.brand} {activeCategory.model} {activeCategory.variant ? `(${activeCategory.variant})` : ''}
              </p>
              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-600 font-bold">
                <span>{activeCategory.seats} Passenger Seats</span>
                <span>•</span>
                <span className={activeCategory.status === 'Active' ? 'text-emerald-700' : 'text-slate-400'}>
                  {activeCategory.status}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 3. Vehicle Registration Number (Required) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Vehicle Registration Number * (e.g. GJ 03 AB 1001)
          </label>
          <div className="relative">
            <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              name="vehicle_number"
              value={formData.vehicle_number}
              onChange={handleChange}
              placeholder="e.g. GJ 03 AB 1001"
              className="w-full pl-9 pr-3.5 py-2 text-xs font-mono font-black uppercase tracking-wider bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          {formErrors.vehicle_number && <p className="text-xs text-rose-600 mt-1">{formErrors.vehicle_number}</p>}
        </div>

        {/* 4. Display Label (Optional) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Display Label <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <input
            type="text"
            name="taxi_name"
            value={formData.taxi_name}
            onChange={handleChange}
            placeholder={`e.g. ${activeCategory?.category_name || 'Car'} Unit 1`}
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
          />
        </div>

        {/* 5. Availability & Status (Optional) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Availability</label>
            <select
              name="availability"
              value={formData.availability}
              onChange={handleChange}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            >
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* 6. Physical Vehicle Photo (Optional) */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Physical Vehicle Photo <span className="text-slate-400 font-normal">(Optional — defaults to category photo)</span>
          </label>
          <div className="flex items-center gap-3">
            {carPhotoPreview ? (
              <div className="relative w-16 h-14 rounded-xl bg-[#0F1D2F] border border-slate-200 overflow-hidden flex-shrink-0">
                <img
                  src={carPhotoPreview}
                  alt="Car Preview"
                  className="w-full h-full object-contain p-1"
                />
                <button
                  type="button"
                  onClick={handleClearPhoto}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700"
                  title="Remove photo"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ) : null}

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs">
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>{carPhotoPreview ? 'Change Photo' : 'Upload Physical Car Photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Actions */}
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
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-sm disabled:opacity-50"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Car' : 'Add Physical Car'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
