import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Users,
  UserCheck,
  UserX,
  Percent,
  IndianRupee,
  Award,
  AlertCircle,
  RefreshCw,
  FileSpreadsheet,
  Clock,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

const DONUT_COLORS = ["#2563eb", "#0b1930"];

function OverviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-2xl bg-white border border-slate-200 p-5"
          >
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="mt-4 h-7 w-16 bg-slate-200 rounded" />
            <div className="mt-4 h-2.5 w-28 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-80 rounded-2xl bg-white border border-slate-200 p-6"
          >
            <div className="h-4 w-44 bg-slate-200 rounded" />
            <div className="mt-2 h-3 w-64 bg-slate-100 rounded" />
            <div className="mt-6 h-56 w-full bg-slate-100 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

function formatTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadOverview = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await apiClient.getOverviewDashboard();
      setData(response);
    } catch (err) {
      setError(err.message || "Unable to fetch overview analytics from Flask API.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  const kpis = data?.kpis;
  const charts = data?.charts;
  const recentActivity = data?.recent_activity || [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-brand-900 text-white p-6 sm:p-7 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand-500/25 text-brand-100 border border-brand-400/30 mb-2">
              Live MySQL Analytics
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Campus Placement Overview
            </h2>
            <p className="mt-1 text-sm text-slate-300 max-w-2xl">
              Executive summary of student placements, salary packages, academic
              distributions, and dataset activity queried directly from MySQL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadOverview(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/15 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <Link
              to="/data-management"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <span>Manage Dataset</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex flex-wrap items-center justify-between gap-3 text-rose-800 text-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadOverview(true)}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {loading ? (
        <OverviewSkeleton />
      ) : !data?.has_data ? (
        <div className="space-y-6">
          <EmptyDatabaseState
            title="No Placement Dataset Found"
            description="Upload a Kaggle Campus Recruitment CSV or load the sample dataset in Data Management to populate all KPI cards and interactive charts."
          />

          {recentActivity.length > 0 && (
            <ChartCard
              title="Recent Dataset Activity"
              subtitle="Historical dataset uploads logged in MySQL"
              badge="Activity Log"
            >
              <RecentActivityList items={recentActivity} />
            </ChartCard>
          )}
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard
              title="Total Students"
              value={kpis.total_students.toLocaleString()}
              subtitle="In MySQL database"
              icon={Users}
              variant="navy"
            />
            <StatCard
              title="Placed Students"
              value={kpis.total_placed.toLocaleString()}
              subtitle="Successful offers"
              icon={UserCheck}
              variant="blue"
            />
            <StatCard
              title="Not Placed"
              value={kpis.total_not_placed.toLocaleString()}
              subtitle="Unplaced records"
              icon={UserX}
              variant="navy"
            />
            <StatCard
              title="Placement Rate"
              value={`${kpis.placement_percentage}%`}
              subtitle="Overall conversion"
              icon={Percent}
              variant="blue"
            />
            <StatCard
              title="Average Salary"
              value={`${kpis.average_salary_lpa} LPA`}
              subtitle="Mean placed CTC"
              icon={IndianRupee}
              variant="blue"
            />
            <StatCard
              title="Highest Salary"
              value={`${kpis.highest_salary_lpa} LPA`}
              subtitle="Top placed package"
              icon={Award}
              variant="navy"
            />
          </div>

          {/* Row 1: Donut Chart + Placement by Specialization */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Placed vs Not Placed Donut Chart */}
            <ChartCard
              title="Placed vs. Not Placed"
              subtitle="Proportion of placed and unplaced students"
              badge="Donut Chart"
            >
              {charts.placed_vs_not_placed?.length > 0 ? (
                <div className="relative h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.placed_vs_not_placed}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={62}
                        outerRadius={92}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {charts.placed_vs_not_placed.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={DONUT_COLORS[index % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [
                          `${value} students`,
                          name,
                        ]}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        height={32}
                        wrapperStyle={{ fontSize: "12px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Center Donut Overlay */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-8">
                    <span className="text-2xl font-bold text-navy-900 tabular-nums">
                      {kpis.placement_percentage}%
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      Placed
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  No placement status records available.
                </div>
              )}
            </ChartCard>

            {/* 2. Placement by Specialization Bar Chart */}
            <ChartCard
              title="Placement by Specialization"
              subtitle="Placed vs. Not Placed counts across academic specializations"
              badge="Bar Chart"
              className="lg:col-span-2"
            >
              {charts.placement_by_specialization?.length > 0 ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={charts.placement_by_specialization}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e2e8f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="specialization"
                        tick={{ fill: "#475569", fontSize: 12 }}
                        axisLine={{ stroke: "#cbd5e1" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "#f1f5f9" }}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="placed_count"
                        name="Placed"
                        fill="#2563eb"
                        radius={[6, 6, 0, 0]}
                        barSize={32}
                      />
                      <Bar
                        dataKey="not_placed_count"
                        name="Not Placed"
                        fill="#0b1930"
                        radius={[6, 6, 0, 0]}
                        barSize={32}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  No specialization records available.
                </div>
              )}
            </ChartCard>
          </div>

          {/* Row 2: Average Salary by Specialization + Academic Performance Histogram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3. Average Salary by Specialization */}
            <ChartCard
              title="Average Salary by Specialization"
              subtitle="Mean and peak CTC packages (LPA) across specializations"
              badge="Salary Bar Chart"
            >
              {charts.avg_salary_by_specialization?.length > 0 ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={charts.avg_salary_by_specialization}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e2e8f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="specialization"
                        tick={{ fill: "#475569", fontSize: 12 }}
                        axisLine={{ stroke: "#cbd5e1" }}
                        tickLine={false}
                      />
                      <YAxis
                        unit=" LPA"
                        tick={{ fill: "#64748b", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "#f1f5f9" }}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="avg_salary_lpa"
                        name="Avg Salary (LPA)"
                        fill="#2563eb"
                        radius={[6, 6, 0, 0]}
                        barSize={32}
                      />
                      <Bar
                        dataKey="max_salary_lpa"
                        name="Max Salary (LPA)"
                        fill="#0b1930"
                        radius={[6, 6, 0, 0]}
                        barSize={32}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  No placed salary records available for specialization breakdown.
                </div>
              )}
            </ChartCard>

            {/* 4. Academic Performance Distribution Histogram */}
            <ChartCard
              title="Academic Performance Distribution"
              subtitle="Student count histogram across degree percentage bins"
              badge="Histogram"
            >
              {charts.academic_distribution_histogram?.length > 0 ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={charts.academic_distribution_histogram}
                      barCategoryGap={2}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e2e8f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="bin_label"
                        tick={{ fill: "#475569", fontSize: 11 }}
                        axisLine={{ stroke: "#cbd5e1" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "#f1f5f9" }}
                        formatter={(value, name) =>
                          name === "Students"
                            ? [`${value} students`, name]
                            : [`${value}%`, name]
                        }
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="student_count"
                        name="Students"
                        fill="#1d4ed8"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  No academic distribution data available.
                </div>
              )}
            </ChartCard>
          </div>

          {/* Row 3: Placement Trends by Academic Scores + Recent Dataset Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 5. Placement Trends by Academic Scores Line Chart */}
            <ChartCard
              title="Placement Trends by Academic Scores"
              subtitle="Placement conversion percentage across academic score bands"
              badge="Trend Line"
              className="lg:col-span-2"
            >
              {charts.placement_trends_by_academic_scores?.length > 0 ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={charts.placement_trends_by_academic_scores}
                      margin={{ top: 10, right: 20, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e2e8f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="performance_band"
                        tick={{ fill: "#475569", fontSize: 12 }}
                        axisLine={{ stroke: "#cbd5e1" }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        unit="%"
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value, name) =>
                          name === "Placement Rate (%)"
                            ? [`${value}%`, name]
                            : [value, name]
                        }
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Line
                        type="monotone"
                        dataKey="placement_percentage"
                        name="Placement Rate (%)"
                        stroke="#2563eb"
                        strokeWidth={3}
                        dot={{
                          r: 5,
                          fill: "#0b1930",
                          stroke: "#2563eb",
                          strokeWidth: 2,
                        }}
                        activeDot={{ r: 7 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  No academic trend data available.
                </div>
              )}
            </ChartCard>

            {/* Recent Dataset Activity Section */}
            <ChartCard
              title="Recent Dataset Activity"
              subtitle="Latest uploads & replacements logged in MySQL"
              badge="Dataset Log"
            >
              {recentActivity.length === 0 ? (
                <div className="h-72 flex flex-col items-center justify-center text-center text-xs text-slate-500">
                  <FileSpreadsheet className="h-8 w-8 text-slate-300 mb-2" />
                  <p>No dataset uploads logged yet.</p>
                </div>
              ) : (
                <RecentActivityList items={recentActivity} />
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

function RecentActivityList({ items }) {
  return (
    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
      {items.map((item) => (
        <div
          key={item.id}
          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-brand-300 transition-colors"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="h-4 w-4 text-brand-600 shrink-0" />
              <p className="text-xs font-semibold text-navy-900 truncate">
                {item.filename}
              </p>
            </div>
            <span
              className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                item.is_active
                  ? "bg-brand-50 text-brand-700 border border-brand-200"
                  : "bg-slate-200/70 text-slate-600"
              }`}
            >
              {item.is_active ? "Active" : "Archived"}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              <strong className="text-navy-900">{item.processed_row_count}</strong>{" "}
              stored ({item.duplicate_count} dup removed)
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="h-3 w-3" />
              {formatTimestamp(item.uploaded_at)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
