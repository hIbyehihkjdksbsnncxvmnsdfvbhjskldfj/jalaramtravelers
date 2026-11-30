import React, { useState, useEffect } from 'react';
import { Upload, Car, Image as ImageIcon } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl } from '../../utils/formatters';

/**
 * Automatically generates clean category display name from Brand + Model
 */
export function generateCategoryName(brand, model) {
  const b = (brand || '').trim();
  const m = (model || '').trim();
  if (!b && !m) return '';
  if (!b) return m;
  if (!m) return b;
  if (m.toLowerCase().startsWith(b.toLowerCase())) return m;
  return `${b} ${m}`;
}

export default function CategoryFormModal({ isOpen, onClose, category, categories = [], onSaved }) {
  const { error: toastError, success: toastSuccess } = useToast();
  const isEditing = !!category;

  const [formData, setFormData] = useState({
    brand: '',
    model: '',
    variant: '',
    seats: 4,
    price_per_km: '',
    description: '',
    status: 'Active'
  });

  const [primaryFile, setPrimaryFile] = useState(null);
  const [primaryPreview, setPrimaryPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (category) {
      setFormData({
        brand: category.brand || '',
        model: category.model || '',
        variant: category.variant || '',
        seats: category.seats || 4,
        price_per_km: category.price_per_km || '',
        description: category.description || '',
        status: category.status || 'Active'
      });
      setPrimaryPreview(getImageUrl(category.image) || '');
    } else {
      setFormData({
        brand: '',
        model: '',
        variant: '',
        seats: 4,
        price_per_km: '',
        description: '',
        status: 'Active'
      });
      setPrimaryPreview('');
    }
    setPrimaryFile(null);
    setFormErrors({});
  }, [category, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.type)) {
        toastError('Only JPG, JPEG, PNG, or WEBP images are permitted');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toastError('Image size cannot exceed 5MB');
        return;
      }
      setPrimaryFile(file);
      setPrimaryPreview(URL.createObjectURL(file));
    }
  };

  const generatedCategoryName = generateCategoryName(formData.brand, formData.model);

  const validate = () => {
    const errors = {};
    if (!formData.brand.trim()) errors.brand = 'Brand is required (e.g. Maruti Suzuki, Toyota, BMW)';
    if (!formData.model.trim()) errors.model = 'Model is required (e.g. Swift Dzire, Innova Crysta, X7)';
    if (!formData.seats || parseInt(formData.seats, 10) < 1) errors.seats = 'Seats must be at least 1';
    if (!formData.price_per_km || parseFloat(formData.price_per_km) <= 0) errors.price_per_km = 'Valid price per KM is required';

    // Prevent duplicate categories for the same brand, model, and variant combination
    const bLower = formData.brand.trim().toLowerCase();
    const mLower = formData.model.trim().toLowerCase();
    const vLower = (formData.variant || '').trim().toLowerCase();

    const isDuplicate = categories.some((c) => {
      if (isEditing && String(c.category_id) === String(category.category_id)) return false;
      const cBLower = (c.brand || '').trim().toLowerCase();
      const cMLower = (c.model || '').trim().toLowerCase();
      const cVLower = (c.variant || '').trim().toLowerCase();
      return bLower === cBLower && mLower === cMLower && vLower === cVLower;
    });

    if (isDuplicate) {
      errors.model = `A category for '${formData.brand} ${formData.model}${formData.variant ? ' (' + formData.variant + ')' : ''}' already exists.`;
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toastError('Please fill in all required fields.');
      return;
    }

    try {
      setSubmitting(true);
      const data = new FormData();
      // Automatically generated using Brand + Model
      data.append('category_name', generatedCategoryName);
      data.append('brand', formData.brand.trim());
      data.append('model', formData.model.trim());
      if (formData.variant) data.append('variant', formData.variant.trim());
      data.append('seats', parseInt(formData.seats, 10));
      data.append('price_per_km', parseFloat(formData.price_per_km));
      if (formData.description) data.append('description', formData.description.trim());
      data.append('status', formData.status);

      if (primaryFile) {
        data.append('image', primaryFile);
      }

      let res;
      if (isEditing) {
        res = await api.put(`/categories/${category.category_id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        res = await api.post('/categories', data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }

      if (res.data && res.data.success) {
        toastSuccess(`Category ${isEditing ? 'updated' : 'created'} successfully!`);
        if (onSaved) onSaved(res.data.data.category);
        onClose();
      }
    } catch (err) {
      console.error('Save category error:', err);
      toastError(err.message || 'Failed to save vehicle category');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Category: ${category.category_name}` : 'Create Vehicle Category'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Brand & Model (Required) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Brand * <span className="text-slate-400 font-normal">(e.g. Maruti Suzuki, Toyota, BMW)</span>
            </label>
            <input
              type="text"
              name="brand"
              value={formData.brand}
              onChange={handleChange}
              placeholder="e.g. Maruti Suzuki"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
            />
            {formErrors.brand && <p className="text-xs text-rose-600 mt-1">{formErrors.brand}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Model * <span className="text-slate-400 font-normal">(e.g. Swift Dzire, Innova Crysta, X7)</span>
            </label>
            <input
              type="text"
              name="model"
              value={formData.model}
              onChange={handleChange}
              placeholder="e.g. Swift Dzire"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
            />
            {formErrors.model && <p className="text-xs text-rose-600 mt-1">{formErrors.model}</p>}
          </div>
        </div>

        {/* Automatically Generated Category Display Name Banner */}
        <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
              Generated Category Name
            </span>
            <span className="text-sm font-black text-slate-900">
              {generatedCategoryName || '(Enter Brand & Model to preview)'}
            </span>
          </div>
          {formData.variant && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 font-bold text-xs shadow-xs">
              {formData.variant}
            </span>
          )}
        </div>

        {/* Variant (Optional), Seats (Required), Price per KM (Required) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Variant <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              name="variant"
              value={formData.variant}
              onChange={handleChange}
              placeholder="e.g. ZXi / AX7 / VX"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Seats *</label>
            <input
              type="number"
              name="seats"
              min="1"
              max="20"
              value={formData.seats}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
            />
            {formErrors.seats && <p className="text-xs text-rose-600 mt-1">{formErrors.seats}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Price / KM (₹) *</label>
            <input
              type="number"
              step="0.5"
              min="1"
              name="price_per_km"
              value={formData.price_per_km}
              onChange={handleChange}
              placeholder="e.g. 13.50"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-black text-slate-900"
            />
            {formErrors.price_per_km && <p className="text-xs text-rose-600 mt-1">{formErrors.price_per_km}</p>}
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
          >
            <option value="Active">Active (Visible to customers on Home, Our Cars, Cab Rates)</option>
            <option value="Inactive">Inactive (Hidden from public website)</option>
          </select>
        </div>

        {/* Primary Category Image Upload */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Category Image <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <div className="flex items-center gap-4">
            <div className="w-24 h-20 rounded-xl bg-[#0F1D2F] border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
              {primaryPreview ? (
                <img
                  src={primaryPreview}
                  alt="Preview"
                  className="w-full h-full object-contain p-1"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <Car className="w-8 h-8 text-amber-400/80" />
              )}
            </div>
            <div className="flex-1">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs">
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>{primaryPreview ? 'Change Photo' : 'Upload Category Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-1">
                PNG, JPG or WEBP up to 5MB. Clean transparent or studio background recommended.
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Description <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <textarea
            name="description"
            rows="2"
            value={formData.description}
            onChange={handleChange}
            placeholder="Brief overview of features, comfort level, suitable trip types..."
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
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
            {submitting ? 'Saving...' : isEditing ? 'Update Category' : 'Create Category'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
