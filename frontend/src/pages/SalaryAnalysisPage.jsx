import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  ZAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  IndianRupee,
  TrendingUp,
  Award,
  ArrowDownRight,
  AlertCircle,
  SlidersHorizontal,
  RotateCcw,
  Lightbulb,
  ShieldCheck,
  Database,
} from "lucide-react";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

const ACADEMIC_BANDS = ["All", "Below 60%", "60% - 69.9%", "70% - 79.9%", "80%+"];

function SalarySkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 p-5">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="mt-4 h-7 w-20 bg-slate-200 rounded" />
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

export default function SalaryAnalysisPage() {
  const [specialization, setSpecialization] = useState("All");
  const [workExperience, setWorkExperience] = useState("All");
  const [academicBand, setAcademicBand] = useState("All");
  const [gender, setGender] = useState("All");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);

  const fetchSalary = useCallback(
    async (isFilterUpdate = false) => {
      if (isFilterUpdate) {
        setUpdating(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await apiClient.getSalaryAnalytics({
          specialization,
          workExperience,
          academicBand,
          gender,
        });
        setData(res);
      } catch (err) {
        setError(err.message || "Failed to fetch salary analytics from MySQL.");
      } finally {
        setLoading(false);
        setUpdating(false);
      }
    },
    [specialization, workExperience, academicBand, gender]
  );

  useEffect(() => {
    fetchSalary(Boolean(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialization, workExperience, academicBand, gender]);

  const handleResetFilters = () => {
    setSpecialization("All");
    setWorkExperience("All");
    setAcademicBand("All");
    setGender("All");
  };

  const hasActiveFilters =
    specialization !== "All" ||
    workExperience !== "All" ||
    academicBand !== "All" ||
    gender !== "All";

  const summary = data?.summary || {};
  const excluded = data?.excluded || {};
  const comparison = data?.placed_comparison || {};
  const filterOpts = data?.filter_options || { specializations: [], genders: [] };
  const workexAnalysis = data?.work_experience_analysis || { available: false, rows: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Salary Analysis</h2>
          <p className="text-sm text-slate-500">
            Compensation analytics for placed students calculated directly from
            MySQL salary records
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
              {summary.placed_with_salary ?? 0} placed offers analyzed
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
        <SalarySkeleton />
      ) : !data?.has_data ? (
        <EmptyDatabaseState
          title="No Placed Salary Records Found"
          description="Upload a Campus Recruitment CSV with placed student salary data in Data Management to view salary analytics."
        />
      ) : (
        <>
          {/* Data Hygiene / Exclusion Transparency Banner */}
          <div className="rounded-2xl border border-brand-200/80 bg-brand-50/70 p-4 flex items-start gap-3 text-xs sm:text-sm text-navy-900">
            <ShieldCheck className="h-5 w-5 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Placed Students Only:</span>{" "}
              Excluded{" "}
              <strong>{excluded.non_placed_excluded ?? 0}</strong> non-placed
              student(s) and{" "}
              <strong>{excluded.placed_missing_salary_excluded ?? 0}</strong>{" "}
              missing-salary record(s) from all average, median, minimum, and
              maximum salary calculations.
            </div>
          </div>

          {/* Interactive Filters */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-brand-600" />
                <h3 className="text-sm font-semibold text-navy-900">
                  Interactive Salary Filters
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Specialization
                </label>
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                >
                  <option value="All">All Specializations</option>
                  {filterOpts.specializations.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              </div>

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
                  <option value="Yes">Work Exp: Yes</option>
                  <option value="No">Work Exp: No</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Academic Score Band
                </label>
                <select
                  value={academicBand}
                  onChange={(e) => setAcademicBand(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                >
                  {ACADEMIC_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band === "All" ? "All Score Bands" : band}
                    </option>
                  ))}
                </select>
              </div>

              {filterOpts.genders.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:bg-white focus:border-brand-500"
                  >
                    <option value="All">All Genders</option>
                    {filterOpts.genders.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </section>

          {!data.has_filtered_data ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <p className="text-base font-semibold text-navy-900">
                No Placed Salary Records Match Current Filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adjust or reset filters to view salary metrics and charts.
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
              {/* 4 Salary KPIs: Average, Median, Highest, Lowest */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <StatCard
                  title="Average Salary"
                  value={`${summary.avg_salary_lpa ?? 0} LPA`}
                  subtitle={`Mean INR: ₹${Number(summary.avg_salary_inr || 0).toLocaleString()}`}
                  icon={IndianRupee}
                  variant="blue"
                />
                <StatCard
                  title="Median Salary"
                  value={`${summary.median_salary_lpa ?? 0} LPA`}
                  subtitle={`Median INR: ₹${Number(summary.median_salary_inr || 0).toLocaleString()}`}
                  icon={TrendingUp}
                  variant="navy"
                />
                <StatCard
                  title="Highest Salary"
                  value={`${summary.max_salary_lpa ?? 0} LPA`}
                  subtitle={`Max INR: ₹${Number(summary.max_salary_inr || 0).toLocaleString()}`}
                  icon={Award}
                  variant="blue"
                />
                <StatCard
                  title="Lowest Salary"
                  value={`${summary.min_salary_lpa ?? 0} LPA`}
                  subtitle={`Min INR: ₹${Number(summary.min_salary_inr || 0).toLocaleString()}`}
                  icon={ArrowDownRight}
                  variant="navy"
                />
              </div>

              {/* 5. Salary Distribution & 6. Average Salary by Specialization */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <ChartCard
                  title="5. Salary Distribution"
                  subtitle="Histogram of placed students across CTC brackets (LPA)"
                  badge="Placed Only"
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.salary_brackets || []}
                        barCategoryGap={3}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="salary_bracket"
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
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Bar
                          dataKey="student_count"
                          name="Placed Students"
                          fill="#1d4ed8"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="6. Average & Median Salary by Specialization"
                  subtitle="Mean, median, and peak CTC (LPA) across specializations"
                  badge="Specialization"
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.by_specialization || []}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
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
                          barSize={26}
                        />
                        <Bar
                          dataKey="median_salary_lpa"
                          name="Median Salary (LPA)"
                          fill="#60a5fa"
                          radius={[6, 6, 0, 0]}
                          barSize={26}
                        />
                        <Bar
                          dataKey="max_salary_lpa"
                          name="Max Salary (LPA)"
                          fill="#0b1930"
                          radius={[6, 6, 0, 0]}
                          barSize={26}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>

              {/* 7. Academic Scores vs Salary (Band Comparison + Scatter Plot) */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <ChartCard
                  title="7a. Salary Comparison by Academic Score Tier"
                  subtitle="Average, min, and max salary across degree score bands"
                  badge="Academic Tiers"
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={data.academic_vs_salary_bands || []}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="academic_band"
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
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Line
                          type="monotone"
                          dataKey="avg_salary_lpa"
                          name="Avg Salary (LPA)"
                          stroke="#2563eb"
                          strokeWidth={3}
                          dot={{ r: 5, fill: "#0b1930" }}
                        />
                        <Line
                          type="monotone"
                          dataKey="max_salary_lpa"
                          name="Max Salary (LPA)"
                          stroke="#0b1930"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          dot={{ r: 4, fill: "#2563eb" }}
                        />
                        <Line
                          type="monotone"
                          dataKey="min_salary_lpa"
                          name="Min Salary (LPA)"
                          stroke="#94a3b8"
                          strokeWidth={2}
                          dot={{ r: 3, fill: "#64748b" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="7b. Degree Score vs. Salary Scatter Plot"
                  subtitle="Individual placed student salaries plotted against degree percentage"
                  badge={
                    data.degree_salary_correlation !== null
                      ? `Pearson r = ${data.degree_salary_correlation}`
                      : "Scatter"
                  }
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          type="number"
                          dataKey="degree_percentage"
                          name="Degree %"
                          unit="%"
                          domain={["auto", "auto"]}
                          tick={{ fill: "#475569", fontSize: 11 }}
                        />
                        <YAxis
                          type="number"
                          dataKey="salary_package_lpa"
                          name="Salary"
                          unit=" LPA"
                          domain={["auto", "auto"]}
                          tick={{ fill: "#64748b", fontSize: 11 }}
                        />
                        <ZAxis range={[45, 45]} />
                        <Tooltip
                          cursor={{ strokeDasharray: "3 3" }}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Scatter
                          name="Placed Students"
                          data={data.academic_vs_salary_points || []}
                          fill="#2563eb"
                          fillOpacity={0.75}
                        />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>

              {/* 8. Work Experience Salary Comparison + Top/Entry Offers */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <ChartCard
                  title="8. Salary Comparison by Work Experience"
                  subtitle="Average, median, and peak offers based on prior work experience"
                  badge={workexAnalysis.available ? "Available" : "Unavailable"}
                >
                  {workexAnalysis.available ? (
                    <>
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={workexAnalysis.rows}
                            margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="work_experience"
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
                              dataKey="median_salary_lpa"
                              name="Median Salary (LPA)"
                              fill="#0b1930"
                              radius={[6, 6, 0, 0]}
                              barSize={32}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {workexAnalysis.rows.map((item) => (
                          <div
                            key={item.work_experience}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                          >
                            <p className="font-semibold text-navy-900">
                              Work Exp: {item.work_experience} ({item.placed_students} placed)
                            </p>
                            <p className="mt-1 text-slate-600">
                              Avg: <strong className="text-brand-700">{item.avg_salary_lpa} LPA</strong> •
                              Median: <strong>{item.median_salary_lpa} LPA</strong>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Range: {item.min_salary_lpa} – {item.max_salary_lpa} LPA
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="h-64 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 flex flex-col items-center justify-center text-center">
                      <Database className="h-6 w-6 text-slate-400 mb-2" />
                      <p className="text-sm font-semibold text-navy-900">
                        Work Experience Data Unavailable
                      </p>
                      <p className="mt-1 text-xs text-slate-500 max-w-xs">
                        No work experience values are available for the selected records.
                      </p>
                    </div>
                  )}
                </ChartCard>

                <ChartCard
                  title="Highest Placed Offers"
                  subtitle="Top compensation records matching current filters"
                  badge="Placed Leaderboard"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                          <th className="pb-2.5 pr-3">Code</th>
                          <th className="pb-2.5 pr-3">Specialization</th>
                          <th className="pb-2.5 pr-3">CGPA</th>
                          <th className="pb-2.5 pr-3">Work Exp</th>
                          <th className="pb-2.5 text-right">Salary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(comparison.top_offers || []).map((row) => (
                          <tr key={row.student_code} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-mono font-semibold text-navy-900">
                              {row.student_code}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              {row.specialization}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums">{row.cgpa}</td>
                            <td className="py-2.5 pr-3">{row.work_experience}</td>
                            <td className="py-2.5 text-right font-bold tabular-nums text-brand-700">
                              {Number(row.salary_package_lpa).toFixed(2)} LPA
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </ChartCard>
              </div>

              {/* Automated Salary Insights Section */}
              <ChartCard
                title="Salary Insights"
                subtitle="Automatically generated observations from placed student records in MySQL"
                badge="Data-Driven Summary"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(data.salary_insights || []).map((insight) => (
                    <div
                      key={insight.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-brand-300 transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100 mb-2">
                        <Lightbulb className="h-3 w-3" />
                        {insight.topic}
                      </span>
                      <h3 className="text-sm font-semibold text-navy-900">
                        {insight.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                        {insight.observation}
                      </p>
                    </div>
                  ))}
                </div>
              </ChartCard>
            </>
          )}
        </>
      )}
    </div>
  );
}
