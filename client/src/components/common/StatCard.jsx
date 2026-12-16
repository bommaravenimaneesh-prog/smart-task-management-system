/**
 * Reusable metric card for dashboard and analytics summaries.
 * Accepts an icon component from lucide-react and semantic tone styling.
 */
function StatCard({ label, value = '—', description, icon: Icon, tone = 'indigo' }) {
  const toneStyles = {
    indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ${
              toneStyles[tone] || toneStyles.indigo
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {description && (
        <p className="mt-3 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

export default StatCard;
