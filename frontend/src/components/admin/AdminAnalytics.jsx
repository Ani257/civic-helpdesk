import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon, AlertTriangle } from 'lucide-react';

const URGENCY_COLORS = {
  E: '#DC2626',
  A1: '#EA580C',
  A2: '#D97706',
  A3: '#2563EB',
};

export default function AdminAnalytics({ stats, departments = [] }) {
  const deptCapacityMap = new Map(
    departments.map((d) => [d.dept_code, d.max_capacity || 20])
  );

  const deptData = Array.isArray(stats?.by_department) ? stats.by_department : [];
  const urgencyData = Array.isArray(stats?.by_urgency)
    ? stats.by_urgency.map((u) => ({
        ...u,
        name: `${u.urgency_code} · ${u.urgency_label}`,
        color: URGENCY_COLORS[u.urgency_code] || '#64748B',
      }))
    : [];

  const totalUrgencyCount = urgencyData.reduce((sum, u) => sum + (u.count || 0), 0);
  const nonZeroUrgency = urgencyData.filter((u) => u.count > 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Department Bar Chart + Workload Strip (7 cols) */}
      <div className="xl:col-span-7 rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-orange-600" aria-hidden="true" />
                Complaints by Bengaluru Agency
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total complaints vs active non-duplicate workload per department
              </p>
            </div>
          </div>

          {deptData.length > 0 ? (
            <div className="w-full h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deptData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="department"
                    tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="count"
                    name="Total Tickets"
                    fill="#0F172A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="active"
                    name="Active (Non-Dup)"
                    fill="#EA580C"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No department statistics available yet.
            </div>
          )}
        </div>

        {/* Compact 5-Department Workload Index Strip */}
        {deptData.length > 0 && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Live Department Workload Index (Overloaded &gt; 0.80)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {deptData.map((d) => {
                const maxCap = deptCapacityMap.get(d.department) || 20;
                const pct = Math.min(100, Math.round(((d.workload_index || 0) / 1.0) * 100));
                const isOverloaded = d.overloaded === true;
                return (
                  <div
                    key={d.department}
                    className={`rounded-xl p-2.5 border ${
                      isOverloaded
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-slate-50/80 border-slate-200/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-slate-900">{d.department}</span>
                      {isOverloaded && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                          <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                          Overloaded
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between text-[11px]">
                      <span className="font-mono font-semibold text-slate-700">
                        {d.active}/{maxCap}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          isOverloaded ? 'text-rose-700' : 'text-slate-500'
                        }`}
                      >
                        idx {Number(d.workload_index || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-1.5 w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOverloaded
                            ? 'bg-rose-600'
                            : d.workload_index >= 0.6
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Urgency Donut Chart (5 cols) */}
      <div className="xl:col-span-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-orange-600" aria-hidden="true" />
            Urgency Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            AI-triaged tickets segmented by SLA severity tier
          </p>
        </div>

        {totalUrgencyCount > 0 ? (
          <div className="w-full h-64 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroUrgency}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={90}
                  paddingAngle={3}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                >
                  {nonZeroUrgency.map((entry) => (
                    <Cell key={entry.urgency_code} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} tickets`, name]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center px-4">
            <PieChartIcon className="w-10 h-10 text-slate-200 mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-500">No triaged urgency data yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Urgency tiers appear once AI-triaged tickets are recorded.
            </p>
          </div>
        )}

        {/* Compact Breakdown Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2 pt-3 border-t border-slate-100">
          {urgencyData.map((u) => {
            const share =
              totalUrgencyCount > 0 ? Math.round((u.count / totalUrgencyCount) * 100) : 0;
            return (
              <div
                key={u.urgency_code}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: u.color }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-slate-700 truncate">
                    {u.urgency_code} · {u.urgency_label}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-slate-900 ml-2 shrink-0">
                  {u.count} <span className="text-slate-400 font-normal">({share}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
