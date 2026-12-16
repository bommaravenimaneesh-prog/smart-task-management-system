import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';

const PIE_COLORS = ['#64748b', '#0ea5e9', '#f59e0b', '#e11d48'];

/**
 * Reusable Recharts wrapper supporting 'bar', 'area', and 'pie' variants.
 * Displays an honest empty state when no backend analytics data has loaded.
 */
function AnalyticsChart({
  title = 'Task Distribution',
  subtitle = 'Database-driven breakdown across workflow states',
  data = [],
  dataKey = 'count',
  nameKey = 'label',
  variant = 'bar',
  emptyDescription = 'This Recharts container will render real MongoDB aggregation results once backend analytics endpoints are connected.',
}) {
  const renderChart = () => {
    if (variant === 'area') {
      return (
        <AreaChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey={nameKey}
            tick={{ fill: '#64748b', fontSize: 12 }}
            axisLine={{ stroke: '#cbd5e1' }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: '#64748b', fontSize: 12 }}
            axisLine={{ stroke: '#cbd5e1' }}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke="#4f46e5"
            strokeWidth={2}
            fill="#c7d2fe"
          />
        </AreaChart>
      );
    }

    if (variant === 'pie') {
      return (
        <PieChart>
          <Tooltip
            contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
          />
          <Pie
            data={data}
            dataKey={dataKey}
            nameKey={nameKey}
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={88}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell key={entry[nameKey] || idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
            ))}
          </Pie>
        </PieChart>
      );
    }

    return (
      <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey={nameKey}
          tick={{ fill: '#64748b', fontSize: 12 }}
          axisLine={{ stroke: '#cbd5e1' }}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: '#64748b', fontSize: 12 }}
          axisLine={{ stroke: '#cbd5e1' }}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
        />
        <Bar
          dataKey={dataKey}
          fill="#4f46e5"
          radius={[6, 6, 0, 0]}
          maxBarSize={48}
        />
      </BarChart>
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          Recharts Ready
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
          <BarChart3 className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            No analytics data loaded yet
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height={256} minWidth={0}>
            {renderChart()}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default AnalyticsChart;
