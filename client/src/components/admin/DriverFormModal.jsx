import React, { useState, useEffect } from 'react';
import { Upload, User } from 'lucide-react';
import Modal from '../common/Modal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getImageUrl } from '../../utils/formatters';

export default function DriverFormModal({ isOpen, onClose, driver, onSaved }) {
  const { error: toastError, success: toastSuccess } = useToast();

  const isEditing = !!driver;

  const [formData, setFormData] = useState({
    driver_name: '',
    phone: '',
    license_number: '',
    address: '',
    availability: 'Available',
    status: 'Active'
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (driver) {
      setFormData({
        driver_name: driver.driver_name || '',
        phone: driver.phone || '',
        license_number: driver.license_number || '',
        address: driver.address || '',
        availability: driver.availability || 'Available',
        status: driver.status || 'Active'
      });
      setPreviewUrl(getImageUrl(driver.driver_photo) || '');
    } else {
      setFormData({
        driver_name: '',
        phone: '',
        license_number: '',
        address: '',
        availability: 'Available',
        status: 'Active'
      });
      setPreviewUrl('');
    }
    setSelectedFile(null);
    setFormErrors({});
  }, [driver, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
        toastError('Only JPG, JPEG, PNG, and WEBP image files are allowed');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toastError('Photo size cannot exceed 5MB');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.driver_name.trim()) errors.driver_name = 'Driver name is required';

    const phoneClean = formData.phone.replace(/[\s\-\(\)\+]/g, '');
    const phoneRegex = /^(?:(?:\+|0{0,2})91(\s*[\-]\s*)?|[0]?)?[6789]\d{9}$/;
    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(phoneClean)) {
      errors.phone = 'Enter valid 10-digit Indian mobile number';
    }

    if (!formData.license_number.trim()) {
      errors.license_number = 'Driving license number is required';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      const data = new FormData();
      data.append('driver_name', formData.driver_name.trim());
      data.append('phone', formData.phone.trim());
      data.append('license_number', formData.license_number.trim().toUpperCase());
      data.append('address', formData.address ? formData.address.trim() : '');
      data.append('availability', formData.availability);
      data.append('status', formData.status);

      if (selectedFile) {
        data.append('driver_photo', selectedFile);
      }

      let res;
      if (isEditing) {
        res = await api.put(`/drivers/${driver.driver_id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        res = await api.post('/drivers', data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }

      if (res.data && res.data.success) {
        toastSuccess(isEditing ? 'Driver profile updated!' : 'Driver added successfully!');
        if (onSaved) onSaved();
        onClose();
      }
    } catch (err) {
      console.error('Driver save error:', err);
      toastError(err.message || 'Failed to save driver.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Driver Profile • ${driver.driver_name}` : 'Register New Chauffeur'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Photo Upload & Preview */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
            Driver Photo (JPG, PNG, WEBP max 5MB)
          </label>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <User className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors border border-slate-200">
              <Upload className="w-3.5 h-3.5" /> Upload Photo
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
        </div>

        {/* Driver Name */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
            Driver Full Name *
          </label>
          <input
            type="text"
            name="driver_name"
            placeholder="e.g. Rajesh Patel"
            value={formData.driver_name}
            onChange={handleChange}
            className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              formErrors.driver_name ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
            }`}
          />
          {formErrors.driver_name && <p className="text-xs text-rose-600 mt-0.5">{formErrors.driver_name}</p>}
        </div>

        {/* Phone & License */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Phone (10 Digits) *
            </label>
            <input
              type="tel"
              name="phone"
              placeholder="e.g. 9173356500"
              maxLength={15}
              value={formData.phone}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.phone ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.phone && <p className="text-xs text-rose-600 mt-0.5">{formErrors.phone}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              License Number *
            </label>
            <input
              type="text"
              name="license_number"
              placeholder="e.g. GJ0120150012345"
              value={formData.license_number}
              onChange={handleChange}
              className={`w-full px-3.5 py-2 text-xs bg-slate-50 border rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                formErrors.license_number ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.license_number && <p className="text-xs text-rose-600 mt-0.5">{formErrors.license_number}</p>}
          </div>
        </div>

        {/* Address */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
            Residential Address
          </label>
          <textarea
            rows={2}
            name="address"
            placeholder="e.g. Shrinathji Complex, Ahmedabad, Gujarat"
            value={formData.address}
            onChange={handleChange}
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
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
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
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
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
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
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all disabled:opacity-50"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Driver' : 'Add Driver'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
