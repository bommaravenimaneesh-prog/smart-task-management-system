/**
 * Reusable pill badge with optional status dot.
 */
function Badge({ label, className = 'bg-slate-100 text-slate-700 ring-slate-200', dotClass }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {dotClass && <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />}
      {label}
    </span>
  );
}

export default Badge;
