import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  Shield,
  KeyRound,
  Database,
  CheckCircle2,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  Save,
  AlertCircle,
  UserPlus,
  Trash2,
  Users,
  ShieldAlert,
  Clock,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';

export default function AdminProfilePage() {
  const { admin, logout, updateCredentials, fetchAdminUsers, createAdminUser, deleteAdminUser } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  // Self Credentials State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(admin?.username || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [savingCredentials, setSavingCredentials] = useState(false);
  const [credError, setCredError] = useState('');
  const [credSuccess, setCredSuccess] = useState('');

  // Admin Users Management State
  const [adminUsers, setAdminUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);

  const [addUsername, setAddUsername] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addConfirmPassword, setAddConfirmPassword] = useState('');
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [showAddConfirmPassword, setShowAddConfirmPassword] = useState(false);

  const [addingAdmin, setAddingAdmin] = useState(false);
  const [addAdminError, setAddAdminError] = useState('');
  const [addAdminSuccess, setAddAdminSuccess] = useState('');

  // Delete state
  const [deletingId, setDeletingId] = useState(null);

  // Sync newUsername when admin object changes
  useEffect(() => {
    if (admin?.username) {
      setNewUsername(admin.username);
    }
  }, [admin]);

  // Load Admin Users List
  const loadAdminUsers = useCallback(async () => {
    setLoadingUsers(true);
    const res = await fetchAdminUsers();
    if (res.success) {
      setAdminUsers(res.admins || []);
    }
    setLoadingUsers(false);
  }, [fetchAdminUsers]);

  useEffect(() => {
    loadAdminUsers();
  }, [loadAdminUsers]);

  // Handle Self Credentials Update
  const handleUpdateCredentials = async (e) => {
    e.preventDefault();
    setCredError('');
    setCredSuccess('');

    if (!currentPassword) {
      setCredError('Please enter your current password to authorize changes.');
      return;
    }

    if (!newUsername.trim()) {
      setCredError('Admin name (username) cannot be blank.');
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setCredError('New password and confirmation password do not match.');
      return;
    }

    try {
      setSavingCredentials(true);
      const res = await updateCredentials(
        currentPassword,
        newUsername.trim(),
        newPassword.trim() || undefined
      );

      if (res.success) {
        toastSuccess('Admin credentials updated successfully!');
        setCredSuccess('Credentials updated successfully. Saved directly in database as plain-text (no hash).');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        loadAdminUsers();
      } else {
        setCredError(res.message || 'Failed to update credentials.');
        toastError(res.message || 'Update failed');
      }
    } catch (err) {
      setCredError(err.message || 'An unexpected error occurred.');
      toastError(err.message || 'Update failed');
    } finally {
      setSavingCredentials(false);
    }
  };

  // Handle Add New Admin User
  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setAddAdminError('');
    setAddAdminSuccess('');

    if (!addUsername.trim()) {
      setAddAdminError('Please enter an admin username.');
      return;
    }

    if (!addPassword.trim()) {
      setAddAdminError('Please enter a password for the new admin.');
      return;
    }

    if (addPassword !== addConfirmPassword) {
      setAddAdminError('Passwords do not match.');
      return;
    }

    try {
      setAddingAdmin(true);
      const res = await createAdminUser(addUsername.trim(), addPassword.trim());

      if (res.success) {
        toastSuccess(`Admin '${addUsername.trim()}' added successfully!`);
        setAddAdminSuccess(`Admin '${addUsername.trim()}' created with plain-text password (no hash).`);
        setAddUsername('');
        setAddPassword('');
        setAddConfirmPassword('');
        loadAdminUsers();
        setTimeout(() => {
          setShowAddAdminModal(false);
          setAddAdminSuccess('');
        }, 1500);
      } else {
        setAddAdminError(res.message || 'Failed to create admin user.');
        toastError(res.message || 'Creation failed');
      }
    } catch (err) {
      setAddAdminError(err.message || 'Failed to create admin.');
      toastError(err.message || 'Creation failed');
    } finally {
      setAddingAdmin(false);
    }
  };

  // Handle Delete Admin User
  const handleDeleteAdmin = async (targetAdmin) => {
    if (targetAdmin.admin_id === admin?.admin_id) {
      toastError('You cannot delete your own account while logged in.');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete admin account "${targetAdmin.username}"?`)) {
      return;
    }

    try {
      setDeletingId(targetAdmin.admin_id);
      const res = await deleteAdminUser(targetAdmin.admin_id);
      if (res.success) {
        toastSuccess(`Admin "${targetAdmin.username}" deleted successfully.`);
        loadAdminUsers();
      } else {
        toastError(res.message || 'Failed to delete admin.');
      }
    } catch (err) {
      toastError(err.message || 'Delete operation failed.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Admin Profile & Security
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage system administrator accounts, add new admins, update credentials, and configure access settings.
        </p>
      </div>

      {/* Top Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <div className="w-16 h-16 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-2xl shadow-lg shadow-amber-500/20">
              {admin?.username?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{admin?.username || 'admin'}</h3>
              <p className="text-xs text-emerald-600 font-bold flex items-center gap-1 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Super Administrator
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-400 font-bold uppercase">Admin ID:</span>
              <span className="font-mono font-bold text-slate-800">#{admin?.admin_id || 1}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-400 font-bold uppercase">Admin Name:</span>
              <span className="font-bold text-slate-800">{admin?.username || 'admin'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-400 font-bold uppercase">Account Role:</span>
              <span className="font-bold text-slate-800">Travel Desk & Fleet Manager</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400 font-bold uppercase">Session Status:</span>
              <span className="font-semibold text-emerald-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Active & Authorized
              </span>
            </div>
          </div>
        </div>

        {/* Security & System Info */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Security Architecture</h3>
              <p className="text-xs text-slate-500">Plain-Text Authentication Guard</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-amber-500" /> MySQL Database Storage
              </span>
              <p className="text-slate-500 text-[11px]">
                Database: <strong>jalaram_travelers</strong>. Admin credentials use direct plain-text storage (no password hashing applied).
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" /> Protected Admin Routing
              </span>
              <p className="text-slate-500 text-[11px]">
                All <code className="bg-slate-200/70 px-1 py-0.5 rounded">/admin/*</code> routes strictly require verified authentication.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={() => logout()}
              className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> End Admin Session
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: CHANGE ADMIN NAME & PASSWORD */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-600" />
              Change Admin Name & Password
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update your administrative login credentials. Saved as direct plain-text (no hash).
            </p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 self-start sm:self-auto">
            Plain-Text Mode (No Hash)
          </span>
        </div>

        {credError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{credError}</span>
          </div>
        )}

        {credSuccess && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2 animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{credSuccess}</span>
          </div>
        )}

        <form onSubmit={handleUpdateCredentials} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Admin Name / Username */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Admin Name (Username)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="admin"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Username used to sign in to the admin panel.</p>
            </div>

            {/* Current Password (Authorization) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Current Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700 focus:outline-none"
                  title={showCurrentPassword ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Required to verify current admin session.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            {/* New Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                New Password (Optional)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700 focus:outline-none"
                  title={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Saved as direct plain-text in MySQL.</p>
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  disabled={!newPassword}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all font-mono disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700 focus:outline-none"
                  title={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Must match new password exactly.</p>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end">
            <button
              type="submit"
              disabled={savingCredentials}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md shadow-amber-500/20 hover:shadow-amber-500/30 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {savingCredentials ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  Saving Changes...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> Save Admin Credentials
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: ADMIN USERS MANAGEMENT (ADD ADMIN USER) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              Manage Admin Users
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Add new administrative users or manage existing system administrators.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAddAdminModal(true);
              setAddAdminError('');
              setAddAdminSuccess('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-sm hover:shadow-md transition-all self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" /> Add Admin User
          </button>
        </div>

        {/* Admin Users Table / List */}
        {loadingUsers ? (
          <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            Loading admin accounts...
          </div>
        ) : adminUsers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No admin users found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase font-bold text-[10px] tracking-wider">
                  <th className="pb-3 pl-2">ID</th>
                  <th className="pb-3">Admin Name</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Registered On</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {adminUsers.map((u) => {
                  const isCurrent = u.admin_id === admin?.admin_id;
                  return (
                    <tr key={u.admin_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-2 font-mono font-bold text-slate-500">#{u.admin_id}</td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center border border-amber-200">
                            {u.username?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">{u.username}</span>
                            {isCurrent && (
                              <span className="text-[10px] text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60 inline-block mt-0.5">
                                You (Logged In)
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 text-slate-600 font-semibold">Administrator</td>
                      <td className="py-3.5 text-slate-500">
                        {u.created_at ? formatDate(u.created_at) : 'N/A'}
                      </td>
                      <td className="py-3.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                        </span>
                      </td>
                      <td className="py-3.5 pr-2 text-right">
                        {isCurrent ? (
                          <span className="text-[10px] text-slate-400 font-semibold">Active Session</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmin(u)}
                            disabled={deletingId === u.admin_id}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title={`Delete admin account ${u.username}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: ADD ADMIN USER */}
      {showAddAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-slate-200 shadow-2xl space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-amber-600" />
                  Add New Admin User
                </h3>
                <p className="text-xs text-slate-500">Grant administrative access to a new user.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAdminModal(false)}
                className="w-7 h-7 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            {addAdminError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{addAdminError}</span>
              </div>
            )}

            {addAdminSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{addAdminSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Admin Name (Username) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={addUsername}
                    onChange={(e) => setAddUsername(e.target.value)}
                    placeholder="e.g. manager_nik"
                    required
                    autoFocus
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showAddPassword ? 'text' : 'password'}
                    value={addPassword}
                    onChange={(e) => setAddPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPassword(!showAddPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700"
                  >
                    {showAddPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Direct plain-text storage (no hash).</p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showAddConfirmPassword ? 'text' : 'password'}
                    value={addConfirmPassword}
                    onChange={(e) => setAddConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddConfirmPassword(!showAddConfirmPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-700"
                  >
                    {showAddConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddAdminModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-md disabled:opacity-50 flex items-center gap-1.5"
                >
                  {addingAdmin ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" /> Create Admin
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
