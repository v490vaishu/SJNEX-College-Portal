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
import { BarChart3, PieChart as PieChartIcon, Activity, Layers, TrendingUp } from 'lucide-react';
import {
  ALL_VALID_COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORIES,
  ComplaintRecord,
  isPendingStatus,
  isResolvedStatus,
} from '../../types/sjnex';

interface ManagementAnalyticsProps {
  complaints: ComplaintRecord[];
}

export const ManagementAnalytics: React.FC<ManagementAnalyticsProps> = ({
  complaints,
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

  // 2. Category-wise Complaints (includes 8 active branches + historical categories if present)
  const categoryData = useMemo(() => {
    return ALL_VALID_COMPLAINT_CATEGORIES.map((category) => {
      const matching = activeComplaints.filter((c) => c.category === category);
      return {
        category,
        total: matching.length,
        inProcess: matching.filter((c) => c.status === 'In Process').length,
        solved: matching.filter((c) => isResolvedStatus(c.status)).length,
      };
    }).filter((item) => item.total > 0);
  }, [activeComplaints]);

  // 2b. Complete 8-Branch Category Report Matrix (shows all 8 branches even at 0 counts)
  const branchSummaryRows = useMemo(() => {
    return COMPLAINT_CATEGORIES.map((branch) => {
      const matching = activeComplaints.filter((c) => c.category === branch);
      return {
        branch,
        total: matching.length,
        pending: matching.filter((c) => isPendingStatus(c.status)).length,
        inProcess: matching.filter((c) => c.status === 'In Process').length,
        solved: matching.filter((c) => isResolvedStatus(c.status)).length,
        forwardedToPrincipal: matching.filter((c) => Boolean(c.forwardedToPrincipal ?? c.forwardedToAdmin2)).length,
      };
    });
  }, [activeComplaints]);

  // 3. Resolved vs Pending vs In Process
  const solvedVsPendingData = useMemo(() => {
    const solved = activeComplaints.filter((c) => isResolvedStatus(c.status)).length;
    const pending = activeComplaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = activeComplaints.filter((c) => c.status === 'In Process').length;
    return [
      { name: 'Resolved', value: solved, color: '#16A765' },
      { name: 'Pending', value: pending, color: '#E6B800' },
      { name: 'In Process', value: inProcess, color: '#ED8533' },
    ].filter((d) => d.value > 0);
  }, [activeComplaints]);

  // 4. In Process Complaints by Category
  const inProcessByCategory = useMemo(() => {
    return categoryData.filter((c) => c.inProcess > 0);
  }, [categoryData]);

  const tooltipStyle = {
    backgroundColor: '#FFFFFF',
    border: '1px solid rgba(50, 169, 214, 0.42)',
    borderRadius: '12px',
    boxShadow: '0 10px 25px -5px rgba(53, 106, 230, 0.16)',
    fontSize: '12px',
    color: '#1E293B',
  };

  const EmptyChartNote = ({ label }: { label: string }) => (
    <div className="h-60 flex flex-col items-center justify-center text-center px-4">
      <p className="text-sm font-bold text-[#356AE6]">{label}</p>
      <p className="text-xs text-[#475569] mt-1 max-w-xs">
        Charts render exclusively from live Cloud Firestore documents with zero hardcoded sample statistics.
      </p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_52%,#E83E8C_100%)] p-6 text-white shadow-md border border-white/20">
        <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
          SJCET Institutional Intelligence
        </p>
        <h2 className="text-2xl font-extrabold tracking-tight mt-1">
          Analytics &amp; Executive Reports
        </h2>
        <p className="text-xs sm:text-sm text-white/90 mt-1 tabular-nums">
          Live metrics computed directly from {activeComplaints.length} active Cloud Firestore complaint records
        </p>
      </div>

      {/* Category-Wise 8-Branch Report Matrix */}
      <div className="bg-white border border-[#32A9D6]/30 rounded-2xl shadow-sm overflow-hidden">
        <div className="h-1 bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
        <div className="px-6 py-4 border-b border-[#D4E0F0]/85 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#356AE6]">Category-Wise Branch Overview (All 8 Categories)</h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Live grievance breakdown across Civil, CAI, CSE, ECE, CSE-DS, EEE, Mechanical, and Others.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#32A9D6]/20 bg-[#EBF1F9] text-xs font-bold text-[#356AE6]">
                <th className="py-3 px-4">Branch / Category</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Pending / Reopened</th>
                <th className="py-3 px-4">In Process</th>
                <th className="py-3 px-4">Solved / Confirmed</th>
                <th className="py-3 px-4">Forwarded to Principal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {branchSummaryRows.map((row) => (
                <tr key={row.branch} className="hover:bg-[#32A9D6]/8 transition-colors">
                  <td className="py-3 px-4 font-bold text-[#1E293B]">{row.branch}</td>
                  <td className="py-3 px-4 font-mono font-bold text-[#356AE6] tabular-nums">{row.total}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#A68200] tabular-nums">{row.pending}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#B85914] tabular-nums">{row.inProcess}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#16A765] tabular-nums">{row.solved}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#E83E8C] tabular-nums">
                    {row.forwardedToPrincipal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Monthly Complaint Statistics */}
        <div className="bg-white border border-[#356AE6]/20 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className="h-1 bg-gradient-to-r from-[#356AE6] to-[#16A765]" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#356AE6]">1. Monthly Complaint Statistics</h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Total submitted vs solved complaints per month
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#356AE6]/10 text-[#16A765] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </span>
            </div>
            {monthlyData.length === 0 ? (
              <EmptyChartNote label="No monthly complaint records yet" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D4E0F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="total" name="Total" fill="#356AE6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="solved" name="Solved" fill="#16A765" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* 2. Category-wise Complaints */}
        <div className="bg-white border border-[#356AE6]/25 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className="h-1 bg-gradient-to-r from-[#356AE6] to-[#32A9D6]" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#C22B72]">2. Category-wise Complaints</h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Distribution across SJCET campus facilities and departments
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#356AE6]/12 text-[#356AE6] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
            </div>
            {categoryData.length === 0 ? (
              <EmptyChartNote label="No category distribution data yet" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D4E0F0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={100}
                      tick={{ fontSize: 11, fill: '#1E293B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="total" name="Complaints" fill="#E83E8C" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* 3. Solved vs Pending */}
        <div className="bg-white border border-[#16A765]/25 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className="h-1 bg-gradient-to-r from-[#16A765] to-[#F2C94C]" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0E6F43]">3. Solved vs Pending Breakdown</h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Current institutional resolution posture across active complaints
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#16A765]/12 text-[#0E6F43] flex items-center justify-center shrink-0">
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
        </div>

        {/* 4. In Process Complaints */}
        <div className="bg-white border border-[#ED8533]/30 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className="h-1 bg-gradient-to-r from-[#ED8533] to-[#32A9D6]" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#C22B72]">4. In Process Complaints</h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Active work-in-progress tickets grouped by campus category
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#ED8533]/14 text-[#C22B72] flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </span>
            </div>
            {inProcessByCategory.length === 0 ? (
              <EmptyChartNote label="No complaints currently in 'In Process' state" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={inProcessByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D4E0F0" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="inProcess" name="In Process" fill="#ED8533" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Complaint Resolution Trends */}
      <div className="bg-white border border-[#32A9D6]/30 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
        <div className="h-1 bg-gradient-to-r from-[#32A9D6] via-[#16A765] to-[#E53950]" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#356AE6]">5. Complaint Resolution Trends</h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Monthly resolution rate (%) and pending volume trajectory
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#F2C94C]/25 text-[#0E6F43] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          {monthlyData.length === 0 ? (
            <EmptyChartNote label="No trend history recorded yet" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4E0F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="resolutionRate"
                    name="Resolution Rate (%)"
                    stroke="#16A765"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#16A765' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="pending"
                    name="Pending Count"
                    stroke="#E6B800"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#E6B800' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
