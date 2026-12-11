import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  GraduationCap,
  Briefcase,
  Award,
  Code2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  RotateCcw,
  Search,
} from "lucide-react";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

const PAGE_SIZE = 15;
const PIE_COLORS = ["#2563eb", "#0b1930", "#60a5fa", "#1e3a8a"];

function StudentSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 p-5">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="mt-4 h-7 w-16 bg-slate-200 rounded" />
            <div className="mt-4 h-2.5 w-28 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-72 rounded-2xl bg-white border border-slate-200 p-6">
            <div className="h-4 w-44 bg-slate-200 rounded" />
            <div className="mt-6 h-48 bg-slate-100 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StudentAnalyticsPage() {
  const { searchQuery: topSearchQuery } = useOutletContext();

  // Interactive filter states
  const [specialization, setSpecialization] = useState("All");
  const [status, setStatus] = useState("All");
  const [workExperience, setWorkExperience] = useState("All");
  const [minScore, setMinScore] = useState("");
  const [maxScore, setMaxScore] = useState("");
  const [localSearch, setLocalSearch] = useState("");
  const [pageOffset, setPageOffset] = useState(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);

  const effectiveSearch = useMemo(() => {
    const local = localSearch.trim();
    const global = (topSearchQuery || "").trim();
    return local || global;
  }, [localSearch, topSearchQuery]);

  const fetchStudentAnalytics = useCallback(
    async (offset = 0, isFilterUpdate = false) => {
      if (isFilterUpdate) {
        setUpdating(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await apiClient.getStudentsAnalytics({
          search: effectiveSearch,
          specialization,
          status,
          workExperience,
          minScore: minScore === "" ? null : Number(minScore),
          maxScore: maxScore === "" ? null : Number(maxScore),
          limit: PAGE_SIZE,
          offset,
        });
        setData(res);
        setPageOffset(offset);
      } catch (err) {
        setError(err.message || "Failed to load student analytics from MySQL.");
      } finally {
        setLoading(false);
        setUpdating(false);
      }
    },
    [effectiveSearch, specialization, status, workExperience, minScore, maxScore]
  );

  useEffect(() => {
    fetchStudentAnalytics(0, Boolean(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSearch, specialization, status, workExperience, minScore, maxScore]);

  const handleResetFilters = () => {
    setSpecialization("All");
    setStatus("All");
    setWorkExperience("All");
    setMinScore("");
    setMaxScore("");
    setLocalSearch("");
  };

  const hasActiveFilters =
    specialization !== "All" ||
    status !== "All" ||
    workExperience !== "All" ||
    minScore !== "" ||
    maxScore !== "" ||
    localSearch.trim() !== "" ||
    (topSearchQuery || "").trim() !== "";

  const cohort = data?.cohort_summary || {};
  const distributions = data?.distributions || {};
  const students = data?.students || [];
  const filteredTotal = data?.filtered_total || 0;
  const specializationsList = ["All", ...(data?.specializations || [])];

  // Build Placed vs Not Placed comparison dataset
  const placedRow = (distributions.placed_vs_not_placed_academics || []).find(
    (r) => r.placement_status === "Placed"
  );
  const notPlacedRow = (distributions.placed_vs_not_placed_academics || []).find(
    (r) => r.placement_status === "Not Placed"
  );

  const academicComparisonData = [
    {
      metric: "SSC %",
      placed: placedRow?.avg_ssc_percentage ?? 0,
      notPlaced: notPlacedRow?.avg_ssc_percentage ?? 0,
    },
    {
      metric: "HSC %",
      placed: placedRow?.avg_hsc_percentage ?? 0,
      notPlaced: notPlacedRow?.avg_hsc_percentage ?? 0,
    },
    {
      metric: "Degree %",
      placed: placedRow?.avg_degree_percentage ?? 0,
      notPlaced: notPlacedRow?.avg_degree_percentage ?? 0,
    },
    {
      metric: "MBA %",
      placed: placedRow?.avg_mba_percentage ?? 0,
      notPlaced: notPlacedRow?.avg_mba_percentage ?? 0,
    },
    {
      metric: "E-Test %",
      placed: placedRow?.avg_etest_percentage ?? 0,
      notPlaced: notPlacedRow?.avg_etest_percentage ?? 0,
    },
  ];

  const genderDist = distributions.gender || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Student Analytics</h2>
          <p className="text-sm text-slate-500">
            Explore academic scores, work experience, specializations,
            employability tests, and gender distributions from MySQL
          </p>
        </div>

        {data?.has_data && (
          <div className="flex items-center gap-2 self-start">
            {updating && (
              <span className="text-xs font-medium text-brand-600">
                Updating...
              </span>
            )}
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-100">
              {filteredTotal} matching student{filteredTotal === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800 text-sm">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <StudentSkeleton />
      ) : !data?.has_data ? (
        <EmptyDatabaseState />
      ) : (
        <>
          {/* Interactive Filter Bar */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-brand-600" />
                <h3 className="text-sm font-semibold text-navy-900">
                  Interactive Cohort Filters
                </h3>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-navy-900 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Specialization Filter */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Specialization
                </label>
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                >
                  {specializationsList.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec === "All" ? "All Specializations" : spec}
                    </option>
                  ))}
                </select>
              </div>

              {/* Placement Status Filter */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Placement Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                >
                  <option value="All">All Statuses</option>
                  <option value="Placed">Placed</option>
                  <option value="Not Placed">Not Placed</option>
                </select>
              </div>

              {/* Work Experience Filter */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Work Experience
                </label>
                <select
                  value={workExperience}
                  onChange={(e) => setWorkExperience(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                >
                  <option value="All">All Experience</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </div>

              {/* Academic Score Range (Min & Max Degree %) */}
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Academic Score Range (Degree %:{" "}
                  {data.score_bounds?.min ?? 0}% – {data.score_bounds?.max ?? 100}%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    placeholder={`Min (${data.score_bounds?.min ?? 0})`}
                    value={minScore}
                    onChange={(e) => setMinScore(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                  />
                  <span className="text-xs text-slate-400 font-medium">to</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    placeholder={`Max (${data.score_bounds?.max ?? 100})`}
                    value={maxScore}
                    onChange={(e) => setMaxScore(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Dynamic Filtered KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <StatCard
              title="Mean CGPA (Filtered)"
              value={cohort.mean_cgpa ?? "—"}
              subtitle={`Mean Degree: ${cohort.mean_degree_percentage ?? "—"}%`}
              icon={GraduationCap}
              variant="blue"
            />
            <StatCard
              title="Mean Employability"
              value={
                cohort.mean_etest_percentage !== null
                  ? `${cohort.mean_etest_percentage}%`
                  : "—"
              }
              subtitle={`Mean MBA: ${cohort.mean_mba_percentage ?? "—"}%`}
              icon={Code2}
              variant="navy"
            />
            <StatCard
              title="Filtered Placement Rate"
              value={
                cohort.placement_rate !== null ? `${cohort.placement_rate}%` : "—"
              }
              subtitle={`${cohort.placed_count ?? 0} placed of ${filteredTotal}`}
              icon={Award}
              variant="blue"
            />
            <StatCard
              title="Work Experience (Yes)"
              value={
                cohort.workex_yes_percentage !== null
                  ? `${cohort.workex_yes_percentage}%`
                  : "—"
              }
              subtitle="Share with prior experience"
              icon={Briefcase}
              variant="navy"
            />
          </div>

          {filteredTotal === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <p className="text-base font-semibold text-navy-900">
                No Students Match Current Filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting the academic score range, specialization, or search term.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {/* Row 1: 1. CGPA & Academic Score Distribution + 2. Work Experience Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <ChartCard
                  title="CGPA & Academic Score Distribution"
                  subtitle="Histogram of students across degree % / CGPA bins"
                  badge="Distribution #1"
                  className="lg:col-span-2"
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={distributions.academic_score || []}
                        barCategoryGap={3}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="bin_label"
                          tick={{ fill: "#475569", fontSize: 10 }}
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
                          dataKey="student_count"
                          name="Total Students"
                          fill="#0b1930"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="placed_count"
                          name="Placed Students"
                          fill="#2563eb"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="Work Experience Distribution"
                  subtitle="Headcount and placement rate by prior work experience"
                  badge="Distribution #2"
                >
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={distributions.work_experience || []}
                          dataKey="student_count"
                          nameKey="category"
                          cx="50%"
                          cy="48%"
                          innerRadius={50}
                          outerRadius={78}
                          paddingAngle={3}
                          strokeWidth={0}
                        >
                          {(distributions.work_experience || []).map((entry, idx) => (
                            <Cell
                              key={entry.category}
                              fill={PIE_COLORS[idx % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value, name) => [`${value} students`, `Work Exp: ${name}`]}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    {(distributions.work_experience || []).map((w) => (
                      <div
                        key={w.category}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                      >
                        <p className="font-semibold text-navy-900">
                          Work Exp: {w.category}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {w.student_count} ({w.placement_rate}% placed)
                        </p>
                      </div>
                    ))}
                  </div>
                </ChartCard>
              </div>

              {/* Row 2: 3. Specialization Distribution + 4. Employability Test Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ChartCard
                  title="Specialization Distribution"
                  subtitle="Total and placed student counts by specialization"
                  badge="Distribution #3"
                >
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={distributions.specialization || []}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="category"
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
                          dataKey="student_count"
                          name="Total Students"
                          fill="#0b1930"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                        <Bar
                          dataKey="placed_count"
                          name="Placed"
                          fill="#2563eb"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="Employability Test Score Distribution"
                  subtitle="Student spread across employability assessment brackets"
                  badge="Distribution #4"
                >
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={distributions.employability || []}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="bin_label"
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
                          dataKey="student_count"
                          name="Students"
                          fill="#1d4ed8"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                        <Bar
                          dataKey="placed_count"
                          name="Placed"
                          fill="#60a5fa"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>

              {/* Row 3: 5. Gender Distribution (if available) + 6. Placed vs Non-Placed Academic Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {genderDist.length > 0 && (
                  <ChartCard
                    title="Gender Distribution"
                    subtitle="Cohort split and placement conversion by gender"
                    badge="Distribution #5"
                  >
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={genderDist}
                            dataKey="student_count"
                            nameKey="category"
                            cx="50%"
                            cy="48%"
                            innerRadius={50}
                            outerRadius={78}
                            paddingAngle={3}
                            strokeWidth={0}
                          >
                            {genderDist.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value, name) => [`${value} students`, name]}
                            contentStyle={{
                              borderRadius: "12px",
                              border: "1px solid #e2e8f0",
                              fontSize: "12px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "12px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      {genderDist.map((g) => (
                        <div
                          key={g.category}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                        >
                          <p className="font-semibold text-navy-900">{g.category}</p>
                          <p className="text-slate-600 mt-0.5">
                            {g.student_count} ({g.placement_rate}% placed)
                          </p>
                        </div>
                      ))}
                    </div>
                  </ChartCard>
                )}

                <ChartCard
                  title="Placed vs. Non-Placed Academic Comparison"
                  subtitle={`Placed Avg CGPA: ${placedRow?.avg_cgpa ?? "—"} | Not Placed Avg CGPA: ${notPlacedRow?.avg_cgpa ?? "—"}`}
                  badge="Comparison #6"
                  className={genderDist.length > 0 ? "lg:col-span-2" : "lg:col-span-3"}
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={academicComparisonData}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="metric"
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
                          cursor={{ fill: "#f1f5f9" }}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="placed"
                          name="Placed Avg (%)"
                          fill="#2563eb"
                          radius={[6, 6, 0, 0]}
                          barSize={28}
                        />
                        <Bar
                          dataKey="notPlaced"
                          name="Not Placed Avg (%)"
                          fill="#0b1930"
                          radius={[6, 6, 0, 0]}
                          barSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>
            </>
          )}

          {/* Searchable Paginated Student Data Table */}
          <ChartCard
            title="Student Academic & Placement Directory"
            subtitle="Searchable and paginated records from MySQL"
            badge={`${filteredTotal} Records`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative w-full sm:w-80">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Search by student code, specialization, gender..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-navy-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-500"
                />
              </div>

              <span className="text-xs text-slate-500">
                Page {Math.floor(pageOffset / PAGE_SIZE) + 1} of{" "}
                {Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE))}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-3">Code</th>
                    <th className="pb-3 pr-3">Gender</th>
                    <th className="pb-3 pr-3">Specialization</th>
                    <th className="pb-3 pr-3">SSC %</th>
                    <th className="pb-3 pr-3">HSC %</th>
                    <th className="pb-3 pr-3">Degree %</th>
                    <th className="pb-3 pr-3">CGPA</th>
                    <th className="pb-3 pr-3">MBA %</th>
                    <th className="pb-3 pr-3">E-Test %</th>
                    <th className="pb-3 pr-3">Work Exp</th>
                    <th className="pb-3 pr-3">Status</th>
                    <th className="pb-3 text-right">Salary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-8 text-center text-slate-500 text-sm">
                        No matching student records found.
                      </td>
                    </tr>
                  ) : (
                    students.map((stu) => (
                      <tr key={stu.id} className="hover:bg-slate-50/90 transition-colors">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">
                          {stu.student_code}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-navy-900">
                          {stu.gender}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">
                          {stu.specialization}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">{stu.ssc_percentage}%</td>
                        <td className="py-2.5 pr-3 tabular-nums">{stu.hsc_percentage}%</td>
                        <td className="py-2.5 pr-3 tabular-nums font-medium">
                          {stu.degree_percentage}%
                        </td>
                        <td className="py-2.5 pr-3 font-semibold tabular-nums text-navy-900">
                          {Number(stu.cgpa).toFixed(2)}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">{stu.mba_percentage}%</td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {stu.employability_test_percentage}%
                        </td>
                        <td className="py-2.5 pr-3">{stu.work_experience}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              stu.placement_status === "Placed"
                                ? "bg-brand-50 text-brand-700 border border-brand-100"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {stu.placement_status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-semibold tabular-nums text-navy-900">
                          {stu.salary_package_lpa !== null
                            ? `${Number(stu.salary_package_lpa).toFixed(2)} LPA`
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Showing {filteredTotal === 0 ? 0 : pageOffset + 1}–
                {Math.min(pageOffset + students.length, filteredTotal)} of {filteredTotal}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageOffset === 0}
                  onClick={() =>
                    fetchStudentAnalytics(Math.max(0, pageOffset - PAGE_SIZE), true)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-navy-900 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pageOffset + PAGE_SIZE >= filteredTotal}
                  onClick={() => fetchStudentAnalytics(pageOffset + PAGE_SIZE, true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-navy-900 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
