import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'amber',
  trend,
  to,
  onClick,
  actionText
}) {
  const colorMap = {
    amber: {
      bg: 'bg-amber-500/10',
      text: 'text-amber-600',
      border: 'border-amber-200/70',
      hoverBorder: 'hover:border-amber-400',
      hoverShadow: 'hover:shadow-amber-500/15',
      badge: 'bg-amber-100 text-amber-800',
      actionBg: 'bg-amber-100 text-amber-800 group-hover:bg-amber-500 group-hover:text-slate-950'
    },
    emerald: {
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-600',
      border: 'border-emerald-200/70',
      hoverBorder: 'hover:border-emerald-400',
      hoverShadow: 'hover:shadow-emerald-500/15',
      badge: 'bg-emerald-100 text-emerald-800',
      actionBg: 'bg-emerald-100 text-emerald-800 group-hover:bg-emerald-600 group-hover:text-white'
    },
    sky: {
      bg: 'bg-sky-500/10',
      text: 'text-sky-600',
      border: 'border-sky-200/70',
      hoverBorder: 'hover:border-sky-400',
      hoverShadow: 'hover:shadow-sky-500/15',
      badge: 'bg-sky-100 text-sky-800',
      actionBg: 'bg-sky-100 text-sky-800 group-hover:bg-sky-600 group-hover:text-white'
    },
    rose: {
      bg: 'bg-rose-500/10',
      text: 'text-rose-600',
      border: 'border-rose-200/70',
      hoverBorder: 'hover:border-rose-400',
      hoverShadow: 'hover:shadow-rose-500/15',
      badge: 'bg-rose-100 text-rose-800',
      actionBg: 'bg-rose-100 text-rose-800 group-hover:bg-rose-600 group-hover:text-white'
    },
    slate: {
      bg: 'bg-slate-500/10',
      text: 'text-slate-700',
      border: 'border-slate-200',
      hoverBorder: 'hover:border-slate-400',
      hoverShadow: 'hover:shadow-slate-500/15',
      badge: 'bg-slate-100 text-slate-700',
      actionBg: 'bg-slate-100 text-slate-700 group-hover:bg-slate-800 group-hover:text-white'
    },
    indigo: {
      bg: 'bg-indigo-500/10',
      text: 'text-indigo-600',
      border: 'border-indigo-200/70',
      hoverBorder: 'hover:border-indigo-400',
      hoverShadow: 'hover:shadow-indigo-500/15',
      badge: 'bg-indigo-100 text-indigo-800',
      actionBg: 'bg-indigo-100 text-indigo-800 group-hover:bg-indigo-600 group-hover:text-white'
    }
  };

  const scheme = colorMap[color] || colorMap.amber;
  const isClickable = Boolean(to || onClick);

  const cardContent = (
    <>
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 group-hover:text-slate-900 transition-colors">
            {title}
          </span>
          {Icon && (
            <div className={`w-9 h-9 rounded-xl ${scheme.bg} ${scheme.text} flex items-center justify-center flex-shrink-0 group-hover:scale-110 group-hover:shadow-sm transition-all`}>
              <Icon className="w-5 h-5 stroke-[2.2]" />
            </div>
          )}
        </div>

        <div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {value}
          </div>
          {subtitle && (
            <div className="text-xs text-slate-500 font-medium mt-1">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      {isClickable && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-600 group-hover:text-slate-950 transition-colors">
            {actionText || 'View Details'}
          </span>
          <span className={`w-6 h-6 rounded-full ${scheme.actionBg} flex items-center justify-center transition-all group-hover:translate-x-1`}>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      )}
    </>
  );

  const baseClasses = `group bg-white rounded-2xl p-5 border ${scheme.border} shadow-sm transition-all duration-200 flex flex-col justify-between ${
    isClickable
      ? `cursor-pointer hover:shadow-lg ${scheme.hoverBorder} ${scheme.hoverShadow} hover:-translate-y-1 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-amber-500/50`
      : 'hover:shadow-md'
  }`;

  if (to) {
    return (
      <Link to={to} className={baseClasses} title={`Click to open ${title}`}>
        {cardContent}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${baseClasses} text-left w-full`} title={`Click to view ${title}`}>
        {cardContent}
      </button>
    );
  }

  return <div className={baseClasses}>{cardContent}</div>;
}
