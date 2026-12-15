import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { Mail, Info, BarChart3, PieChart as PieChartIcon, Activity, Layers, TrendingUp } from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  ComplaintRecord,
  EmailLogRecord,
  formatTimestamp,
  isPendingStatus,
  isResolvedStatus,
} from '../../types/sjnex';

interface ManagementAnalyticsProps {
  complaints: ComplaintRecord[];
  emailLogs: EmailLogRecord[];
}

export const ManagementAnalytics: React.FC<ManagementAnalyticsProps> = ({
  complaints,
  emailLogs,
}) => {
  const activeComplaints = useMemo(
    () => complaints.filter((c) => !c.isRemoved),
    [complaints]
  );

  // 1. Monthly Complaint Statistics & 5. Resolution Trends (computed from actual Firestore timestamps)
  const monthlyData = useMemo(() => {
    const map = new Map<
      string,
      { month: string; sortKey: string; total: number; solved: number; pending: number; inProcess: number }
    >();

    activeComplaints.forEach((c) => {
      const dt = c.createdAt?.toDate ? c.createdAt.toDate() : new Date();
      const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(dt);
      const entry = map.get(sortKey) ?? {
        month: label,
        sortKey,
        total: 0,
        solved: 0,
        pending: 0,
        inProcess: 0,
      };
      entry.total += 1;
      if (isResolvedStatus(c.status)) entry.solved += 1;
      else if (c.status === 'In Process') entry.inProcess += 1;
      else if (isPendingStatus(c.status)) entry.pending += 1;
      map.set(sortKey, entry);
    });

    return Array.from(map.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((item) => ({
        ...item,
        resolutionRate: item.total > 0 ? Math.round((item.solved / item.total) * 100) : 0,
      }));
  }, [activeComplaints]);

  // 2. Category-wise Complaints
  const categoryData = useMemo(() => {
    return COMPLAINT_CATEGORIES.map((category) => {
      const matching = activeComplaints.filter((c) => c.category === category);
      return {
        category,
        total: matching.length,
        inProcess: matching.filter((c) => c.status === 'In Process').length,
        solved: matching.filter((c) => isResolvedStatus(c.status)).length,
      };
    }).filter((item) => item.total > 0);
  }, [activeComplaints]);

  // 3. Resolved vs Pending vs In Process
  const solvedVsPendingData = useMemo(() => {
    const solved = activeComplaints.filter((c) => isResolvedStatus(c.status)).length;
    const pending = activeComplaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = activeComplaints.filter((c) => c.status === 'In Process').length;
    return [
      { name: 'Resolved', value: solved, color: '#059669' },
      { name: 'Pending', value: pending, color: '#EA580C' },
      { name: 'In Process', value: inProcess, color: '#2563EB' },
    ].filter((d) => d.value > 0);
  }, [activeComplaints]);

  // 4. In Process Complaints by Category
  const inProcessByCategory = useMemo(() => {
    return categoryData.filter((c) => c.inProcess > 0);
  }, [categoryData]);

  const tooltipStyle = {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '12px',
    boxShadow: '0 10px 25px -5px rgba(23, 37, 84, 0.12)',
    fontSize: '12px',
    color: '#172554',
  };

  const EmptyChartNote = ({ label }: { label: string }) => (
    <div className="h-60 flex flex-col items-center justify-center text-center px-4">
      <p className="text-sm font-bold text-[#172554]">{label}</p>
      <p className="text-xs text-slate-500 mt-1 max-w-xs">
        Charts render exclusively from live Cloud Firestore documents with zero hardcoded sample statistics.
      </p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#1E3A8A] p-6 text-white shadow-md border border-[#FEF3C7]/20">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FEF3C7]">
          SJCET Institutional Intelligence
        </p>
        <h2 className="text-2xl font-extrabold tracking-tight mt-1">
          Analytics &amp; Executive Reports
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1 tabular-nums">
          Live metrics computed directly from {activeComplaints.length} active Cloud Firestore complaint records
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Monthly Complaint Statistics */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#172554]">1. Monthly Complaint Statistics</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total submitted vs solved complaints per month
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
          </div>
          {monthlyData.length === 0 ? (
            <EmptyChartNote label="No monthly complaint records yet" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="total" name="Total" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="solved" name="Solved" fill="#0F766E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. Category-wise Complaints */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#172554]">2. Category-wise Complaints</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribution across SJCET campus facilities and departments
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          {categoryData.length === 0 ? (
            <EmptyChartNote label="No category distribution data yet" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={100}
                    tick={{ fontSize: 11, fill: '#172554', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="total" name="Complaints" fill="#7C3AED" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. Solved vs Pending */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#172554]">3. Solved vs Pending Breakdown</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current institutional resolution posture across active complaints
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
              <PieChartIcon className="w-4 h-4" />
            </span>
          </div>
          {solvedVsPendingData.length === 0 ? (
            <EmptyChartNote label="No active complaints to compare yet" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={solvedVsPendingData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {solvedVsPendingData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. In Process Complaints */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#172554]">4. In Process Complaints</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Active work-in-progress tickets grouped by campus category
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          {inProcessByCategory.length === 0 ? (
            <EmptyChartNote label="No complaints currently in 'In Process' state" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inProcessByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="inProcess" name="In Process" fill="#0284C7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 5. Complaint Resolution Trends */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#172554]">5. Complaint Resolution Trends</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Monthly resolution rate (%) and pending volume trajectory
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#172554] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </span>
        </div>
        {monthlyData.length === 0 ? (
          <EmptyChartNote label="No trend history recorded yet" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="resolutionRate"
                  name="Resolution Rate (%)"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0F766E' }}
                />
                <Line
                  type="monotone"
                  dataKey="pending"
                  name="Pending Count"
                  stroke="#7C3AED"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#7C3AED' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Email Automation Event & Cloud Functions Dispatch Ledger */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#172554] text-[#FEF3C7] flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#172554]">
                Email Notification Ledger (Pending Backend Configuration)
              </h3>
              <p className="text-xs text-slate-500">
                Running on Firebase Spark (Free) Plan — in-app notifications are live; outbound email delivery is pending backend configuration and has not been sent.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-amber-50/80 border-b border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Firebase Spark (Free) Plan Active:</strong> Outbound emails are <strong>not sent</strong> without a configured backend mail service. Privacy-safe email records (zero student PII for Admin 1 &amp; Admin 2) are logged here as <strong>Pending Backend (Not Sent)</strong>, while all in-app notifications and live status updates work immediately.
          </span>
        </div>

        {emailLogs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No email notification events logged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/60 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Template</th>
                  <th className="py-3.5 px-4">Recipient</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Delivery Status</th>
                  <th className="py-3.5 px-4">Logged At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {emailLogs.slice(0, 50).map((log) => {
                  const statusBadgeClass =
                    log.deliveryStatus === 'Delivered'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : log.deliveryStatus === 'Sent'
                        ? 'bg-blue-50 text-[#2563EB] border-blue-200'
                        : log.deliveryStatus === 'Failed'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';
                  const statusLabel =
                    log.deliveryStatus === 'Queued' || log.deliveryStatus === 'pending_free_tier'
                      ? 'Pending Backend (Not Sent)'
                      : log.deliveryStatus;

                  return (
                    <tr key={log.emailLogId} className="hover:bg-[#F1F5F9]/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#2563EB] whitespace-nowrap">
                        {log.ticketNumber || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-[#172554] whitespace-nowrap">
                        {log.templateName}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{log.recipientLabel}</td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs truncate" title={log.subject}>
                        {log.subject}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md border font-mono font-semibold whitespace-nowrap ${statusBadgeClass}`}
                          title={log.reason}
                        >
                          {statusLabel}
                          {typeof log.retryCount === 'number' && log.retryCount > 0
                            ? ` (retries: ${log.retryCount})`
                            : ''}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTimestamp(log.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
