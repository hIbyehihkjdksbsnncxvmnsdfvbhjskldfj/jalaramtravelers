import React from 'react';

export function TableSkeleton({ rows = 5, cols = 6 }) {
  return (
    <div className="w-full bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm animate-pulse">
      <div className="h-12 bg-slate-100 border-b border-slate-200" />
      <div className="divide-y divide-slate-100">
        {[...Array(rows)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-6 py-4">
            {[...Array(cols)].map((_, j) => (
              <div
                key={j}
                className="h-4 bg-slate-200 rounded"
                style={{ width: `${Math.max(40, (100 / cols) * (0.6 + (j % 3) * 0.2))}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm animate-pulse">
          <div className="h-48 bg-slate-200 rounded-xl mb-4" />
          <div className="h-5 bg-slate-200 rounded w-3/4 mb-3" />
          <div className="h-4 bg-slate-100 rounded w-1/2 mb-4" />
          <div className="flex justify-between items-center pt-4 border-t border-slate-100">
            <div className="h-6 bg-slate-200 rounded w-1/3" />
            <div className="h-9 bg-slate-200 rounded w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm animate-pulse flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-3 bg-slate-200 rounded w-24" />
            <div className="h-8 bg-slate-200 rounded w-16" />
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, actionText, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
      {Icon && (
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
          <Icon className="w-8 h-8" />
        </div>
      )}
      <h3 className="text-lg font-bold text-slate-800 mb-1">{title}</h3>
      <p className="text-sm text-slate-500 max-w-sm mb-6">{description}</p>
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl shadow-sm transition-all transform active:scale-95 text-sm"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}
