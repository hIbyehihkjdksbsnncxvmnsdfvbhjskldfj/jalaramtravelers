import React, { useState, useEffect } from 'react';
import { Upload, Car, Trash2, Image as ImageIcon } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl } from '../../utils/formatters';

export default function CarFormModal({ isOpen, onClose, taxi, onSaved }) {
  const { error: toastError, success: toastSuccess } = useToast();

  const isEditing = !!taxi;

  const [formData, setFormData] = useState({
    taxi_name: '',
    vehicle_number: '',
    brand: '',
    model: '',
    seats: 4,
    price_per_km: '',
    availability: 'Available',
    status: 'Active'
  });

  // Primary Vehicle Photo
  const [primaryFile, setPrimaryFile] = useState(null);
  const [primaryPreview, setPrimaryPreview] = useState('');

  // Additional Vehicle Photos (existing + newly uploaded from device)
  // Each item: { id: string, type: 'existing' | 'new', url?: string, file?: File, previewUrl: string, name?: string }
  const [additionalPhotos, setAdditionalPhotos] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (taxi) {
      setFormData({
        taxi_name: taxi.taxi_name || '',
        vehicle_number: taxi.vehicle_number || '',
        brand: taxi.brand || '',
        model: taxi.model || '',
        seats: taxi.seats || 4,
        price_per_km: taxi.price_per_km || '',
        availability: taxi.availability || 'Available',
        status: taxi.status || 'Active'
      });
      setPrimaryPreview(getImageUrl(taxi.image) || '');

      // Load existing additional gallery photos
      if (taxi.gallery) {
        try {
          const parsed = typeof taxi.gallery === 'string' ? JSON.parse(taxi.gallery) : taxi.gallery;
          if (Array.isArray(parsed)) {
            setAdditionalPhotos(
              parsed
                .map((item, idx) => {
                  const pathOrUrl = typeof item === 'string' ? item : item?.url || '';
                  if (!pathOrUrl) return null;
                  return {
                    id: `existing-${idx}-${pathOrUrl}`,
                    type: 'existing',
                    url: pathOrUrl,
                    previewUrl: getImageUrl(pathOrUrl) || ''
                  };
                })
                .filter(Boolean)
            );
          } else {
            setAdditionalPhotos([]);
          }
        } catch {
          setAdditionalPhotos([]);
        }
      } else {
        setAdditionalPhotos([]);
      }
    } else {
      setFormData({
        taxi_name: '',
        vehicle_number: '',
        brand: '',
        model: '',
        seats: 4,
        price_per_km: '',
        availability: 'Available',
        status: 'Active'
      });
      setPrimaryPreview('');
      setAdditionalPhotos([]);
    }
    setPrimaryFile(null);
    setFormErrors({});
  }, [taxi, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: null }));
  };

  // Primary Photo selection handler
  const handlePrimaryFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];

      if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
        toastError('Only JPG, JPEG, PNG, and WEBP image files are allowed');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toastError('Primary image size cannot exceed 5MB');
        return;
      }
      setPrimaryFile(file);
      setPrimaryPreview(URL.createObjectURL(file));
    }
  };

  // Additional Photos selection handler (multiple files from device)
  const handleAdditionalFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];

    const newPhotos = [];
    for (const file of files) {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
        toastError(`"${file.name}" is not supported. Use JPG, JPEG, PNG, or WEBP.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        toastError(`"${file.name}" exceeds the 5MB size limit.`);
        continue;
      }

      newPhotos.push({
        id: `new-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'new',
        file: file,
        previewUrl: URL.createObjectURL(file),
        name: file.name
      });
    }

    if (newPhotos.length > 0) {
      setAdditionalPhotos((prev) => [...prev, ...newPhotos]);
    }

    // Reset input so user can choose more files later
    e.target.value = '';
  };

  // Remove individual additional photo
  const handleRemoveAdditionalPhoto = (photoId) => {
    setAdditionalPhotos((prev) => {
      const item = prev.find((p) => p.id === photoId);
      if (item && item.type === 'new' && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const validate = () => {
    const errors = {};
    if (!formData.taxi_name.trim()) errors.taxi_name = 'Taxi name is required';
    if (!formData.vehicle_number.trim()) errors.vehicle_number = 'Vehicle number is required';
    if (!formData.brand.trim()) errors.brand = 'Brand is required';
    if (!formData.model.trim()) errors.model = 'Model is required';
    if (!formData.seats || parseInt(formData.seats, 10) < 1) errors.seats = 'Valid seating capacity required';
    if (!formData.price_per_km || parseFloat(formData.price_per_km) <= 0) errors.price_per_km = 'Valid price per KM required';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      const data = new FormData();
      data.append('taxi_name', formData.taxi_name.trim());
      data.append('vehicle_number', formData.vehicle_number.trim().toUpperCase());
      data.append('brand', formData.brand.trim());
      data.append('model', formData.model.trim());
      data.append('seats', parseInt(formData.seats, 10));
      data.append('price_per_km', parseFloat(formData.price_per_km));
      data.append('availability', formData.availability);
      data.append('status', formData.status);

      // Primary vehicle photo
      if (primaryFile) {
        data.append('image', primaryFile);
      }

      // Retained existing additional photos
      const existingUrls = additionalPhotos
        .filter((p) => p.type === 'existing' && p.url)
        .map((p) => p.url);
      data.append('gallery', JSON.stringify(existingUrls));

      // New additional photos selected from device
      additionalPhotos
        .filter((p) => p.type === 'new' && p.file)
        .forEach((p) => {
          data.append('gallery_images', p.file);
        });

      let res;
      if (isEditing) {
        res = await api.put(`/taxis/${taxi.taxi_id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        res = await api.post('/taxis', data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }

      if (res.data && res.data.success) {
        toastSuccess(isEditing ? 'Vehicle updated successfully!' : 'New vehicle added successfully!');
        if (onSaved) onSaved();
        onClose();
      }
    } catch (err) {
      console.error('Car save error:', err);
      toastError(err.message || 'Failed to save vehicle.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Vehicle • ${taxi.taxi_name}` : 'Add New Vehicle to Fleet'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Primary Vehicle Photo Upload & Preview */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Primary Vehicle Photo (JPG, JPEG, PNG, WEBP max 5MB)
          </label>
          <div className="flex items-center gap-4">
            <div className="w-24 h-18 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
              {primaryPreview ? (
                <img src={primaryPreview} alt="Primary Vehicle Photo" className="w-full h-full object-cover" />
              ) : (
                <Car className="w-8 h-8 text-slate-300" />
              )}
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors border border-slate-200 shadow-2xs">
              <Upload className="w-3.5 h-3.5 text-amber-600" /> Select Primary Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                onChange={handlePrimaryFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Additional Vehicle Photos */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-amber-600" /> Additional Vehicle Photos
            </span>
            <span className="text-[11px] text-slate-500 font-semibold">
              {additionalPhotos.length} {additionalPhotos.length === 1 ? 'photo' : 'photos'} added
            </span>
          </div>

          {/* Upload Multiple Images Directly from Device */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl transition-colors border border-slate-200 shadow-2xs">
              <Upload className="w-3.5 h-3.5 text-amber-600" />
              <span>Upload Additional Photos</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/jpg"
                onChange={handleAdditionalFilesChange}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-slate-400">
              JPG, JPEG, PNG, WEBP (Max 5MB each)
            </span>
          </div>

          {/* Gallery Thumbnails List */}
          {additionalPhotos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {additionalPhotos.map((item, idx) => (
                <div
                  key={item.id}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white h-24 shadow-2xs"
                >
                  <img
                    src={item.previewUrl}
                    alt={`Vehicle Photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveAdditionalPhoto(item.id)}
                      className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-md focus:outline-none transition-transform hover:scale-105"
                      title="Remove this photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Taxi Name */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
            Taxi Name *
          </label>
          <input
            type="text"
            name="taxi_name"
            placeholder="e.g. Swift Dzire Premium"
            value={formData.taxi_name}
            onChange={handleChange}
            className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              formErrors.taxi_name ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
            }`}
          />
          {formErrors.taxi_name && <p className="text-xs text-rose-600 mt-0.5">{formErrors.taxi_name}</p>}
        </div>

        {/* Vehicle Number & Seats */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Vehicle Number *
            </label>
            <input
              type="text"
              name="vehicle_number"
              placeholder="e.g. GJ-01-AB-1234"
              value={formData.vehicle_number}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.vehicle_number ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.vehicle_number && <p className="text-xs text-rose-600 mt-0.5">{formErrors.vehicle_number}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Seats *
            </label>
            <input
              type="number"
              name="seats"
              min={1}
              max={30}
              value={formData.seats}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.seats ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.seats && <p className="text-xs text-rose-600 mt-0.5">{formErrors.seats}</p>}
          </div>
        </div>

        {/* Brand & Model */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Brand *
            </label>
            <input
              type="text"
              name="brand"
              placeholder="e.g. Maruti Suzuki / Toyota"
              value={formData.brand}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.brand ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.brand && <p className="text-xs text-rose-600 mt-0.5">{formErrors.brand}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Model *
            </label>
            <input
              type="text"
              name="model"
              placeholder="e.g. Dzire VXI / Innova Crysta"
              value={formData.model}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.model ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.model && <p className="text-xs text-rose-600 mt-0.5">{formErrors.model}</p>}
          </div>
        </div>

        {/* Price per KM */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
            Price Per KM (INR ₹) *
          </label>
          <input
            type="number"
            step="0.01"
            min="1"
            name="price_per_km"
            placeholder="e.g. 14.50"
            value={formData.price_per_km}
            onChange={handleChange}
            className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              formErrors.price_per_km ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
            }`}
          />
          {formErrors.price_per_km && <p className="text-xs text-rose-600 mt-0.5">{formErrors.price_per_km}</p>}
        </div>

        {/* Availability & Status */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Availability
            </label>
            <select
              name="availability"
              value={formData.availability}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
            >
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Status
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-md transition-all disabled:opacity-50"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Vehicle' : 'Add Vehicle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
