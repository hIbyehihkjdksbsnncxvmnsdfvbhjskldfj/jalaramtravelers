import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  MessageSquare,
  Search,
  CheckCircle,
  Clock,
  Trash2,
  Phone,
  RefreshCw,
  MessageCircle,
  MailQuestion
} from 'lucide-react';
import Badge from '../../components/common/Badge';
import { TableSkeleton, EmptyState } from '../../components/common/LoadingSkeleton';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';

export default function AdminContactPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { error: toastError, success: toastSuccess } = useToast();

  const urlStatus = searchParams.get('status') || 'All';
  const urlSearch = searchParams.get('search') || '';

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState(urlStatus);

  const fetchMessages = async (isManual = false, overrideFilters = {}) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const currentStatus = overrideFilters.status !== undefined ? overrideFilters.status : statusFilter;
      const currentSearch = overrideFilters.search !== undefined ? overrideFilters.search : searchTerm;

      const params = {
        search: currentSearch.trim()
      };
      if (currentStatus !== 'All') {
        params.status = currentStatus;
      }

      const res = await api.get('/contact', { params });
      if (res.data && res.data.success) {
        setMessages(res.data.data.messages || []);
      }
    } catch (err) {
      console.error('Failed to load contact messages:', err);
      toastError(err.message || 'Failed to load inquiries');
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
    fetchMessages(false, { status: currentUrlStatus, search: currentUrlSearch });
  }, [searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMessages();
  };

  const handleMarkRead = async (msg) => {
    try {
      const res = await api.patch(`/contact/${msg.message_id}/read`);
      if (res.data && res.data.success) {
        toastSuccess('Message marked as Read');
        fetchMessages();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update message');
    }
  };

  const handleMarkReplied = async (msg) => {
    try {
      const res = await api.patch(`/contact/${msg.message_id}/replied`);
      if (res.data && res.data.success) {
        toastSuccess('Message marked as Replied');
        fetchMessages();
      }
    } catch (err) {
      toastError(err.message || 'Failed to update message');
    }
  };

  const handleDelete = async (msg) => {
    if (window.confirm(`Delete inquiry from ${msg.name}?`)) {
      try {
        const res = await api.delete(`/contact/${msg.message_id}`);
        if (res.data && res.data.success) {
          toastSuccess('Message deleted');
          fetchMessages();
        }
      } catch (err) {
        toastError(err.message || 'Failed to delete message');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Customer Inquiries & Messages
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review customer contact requests, mark them read or replied, and follow up directly.
          </p>
        </div>

        <button
          onClick={() => fetchMessages(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-sm transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, phone, message content..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs font-bold text-slate-500">Status:</span>
          {['All', 'New', 'Read', 'Replied'].map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                const nextParams = {};
                if (st !== 'All') nextParams.status = st;
                if (searchTerm) nextParams.search = searchTerm;
                setSearchParams(nextParams);
              }}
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

      {/* Messages Table / Cards */}
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : messages.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Sender</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Message</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {messages.map((msg) => (
                  <tr key={msg.message_id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Date */}
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatDate(msg.created_at)}
                    </td>

                    {/* Sender Name */}
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {msg.name}
                    </td>

                    {/* Phone */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800">{msg.phone}</span>
                        <a
                          href={`https://wa.me/91${msg.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded transition-colors"
                          title="Chat on WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>

                    {/* Message Body */}
                    <td className="py-3.5 px-4 text-slate-700 max-w-md">
                      <div className="line-clamp-2 leading-relaxed">{msg.message}</div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <Badge status={msg.status} />
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {msg.status === 'New' && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(msg)}
                            className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold rounded-lg transition-colors text-[11px]"
                            title="Mark as Read"
                          >
                            Mark Read
                          </button>
                        )}
                        {msg.status !== 'Replied' && (
                          <button
                            type="button"
                            onClick={() => handleMarkReplied(msg)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg transition-colors text-[11px]"
                            title="Mark as Replied"
                          >
                            Mark Replied
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(msg)}
                          className="p-1.5 bg-slate-100 hover:bg-rose-100 hover:text-rose-700 text-slate-600 rounded-lg transition-colors"
                          title="Delete message"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={MailQuestion}
          title="No customer messages"
          description="There are no contact inquiries matching your current status filter."
          actionText="Clear Filter"
          onAction={() => {
            setStatusFilter('All');
            setSearchTerm('');
            fetchMessages();
          }}
        />
      )}
    </div>
  );
}
