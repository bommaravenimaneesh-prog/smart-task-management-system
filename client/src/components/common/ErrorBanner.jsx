import { AlertCircle } from 'lucide-react';

/**
 * Displays normalized API error messages along with optional Zod field-level details.
 */
function ErrorBanner({ error }) {
  if (!error) return null;

  const message = typeof error === 'string' ? error : error.message;
  const fieldErrors = typeof error === 'object' && Array.isArray(error.errors)
    ? error.errors
    : [];

  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div className="space-y-1">
          <p className="font-semibold">{message}</p>
          {fieldErrors.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-rose-700">
              {fieldErrors.map((item, idx) => (
                <li key={`${item.field}-${idx}`}>
                  {item.field ? `${item.field}: ` : ''}
                  {item.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default ErrorBanner;
