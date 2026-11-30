import React from 'react';

export default function Badge({ status, variant = 'status', className = '' }) {
  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';

  const normalized = String(status || '').trim();

  switch (normalized) {
    case 'Pending':
    case 'New':
      colorClasses = 'bg-amber-50 text-amber-700 border-amber-200/80 ring-1 ring-amber-400/20';
      break;
    case 'Confirmed':
    case 'Read':
      colorClasses = 'bg-sky-50 text-sky-700 border-sky-200/80 ring-1 ring-sky-400/20';
      break;
    case 'Completed':
    case 'Replied':
    case 'Available':
    case 'Active':
      colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200/80 ring-1 ring-emerald-400/20';
      break;
    case 'Rejected':
    case 'Unavailable':
      colorClasses = 'bg-rose-50 text-rose-700 border-rose-200/80 ring-1 ring-rose-400/20';
      break;
    case 'Cancelled':
    case 'Inactive':
      colorClasses = 'bg-slate-100 text-slate-600 border-slate-200 ring-1 ring-slate-300/30';
      break;
    case 'One Way':
      colorClasses = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
      break;
    case 'Round Trip':
      colorClasses = 'bg-purple-50 text-purple-700 border-purple-200/80';
      break;
    default:
      colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border shadow-sm ${colorClasses} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70"></span>
      {normalized || 'N/A'}
    </span>
  );
}
