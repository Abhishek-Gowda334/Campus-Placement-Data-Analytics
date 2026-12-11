import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import {
  Target,
  GraduationCap,
  Briefcase,
  TrendingUp,
  AlertCircle,
  Lightbulb,
  Database,
  Info,
} from "lucide-react";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

function UnavailableMetricCard({ title, columnHint }) {
  return (
    <div className="h-64 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 flex flex-col items-center justify-center text-center">
      <div className="h-10 w-10 rounded-xl bg-slate-200/70 text-slate-500 flex items-center justify-center mb-3">
        <Database className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-navy-900">
        {title} Unavailable
      </p>
      <p className="mt-1 text-xs text-slate-500 max-w-xs leading-relaxed">
        The currently uploaded dataset does not contain{" "}
        <span className="font-mono text-slate-700">{columnHint}</span>. No
        synthetic values are generated.
      </p>
    </div>
  );
}

function getHeatmapCellStyle(val) {
  if (val >= 0.75) return "bg-navy-900 text-white";
  if (val >= 0.45) return "bg-brand-600 text-white";
  if (val >= 0.2) return "bg-brand-100 text-brand-900";
  if (val > -0.15) return "bg-slate-50 text-slate-700";
  if (val > -0.45) return "bg-amber-50 text-amber-900";
  return "bg-rose-100 text-rose-900";
}

export default function PlacementAnalysisPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getPlacementAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to fetch placement analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const overall = data?.overall || {};
  const cgpaRows = data?.avg_cgpa_by_status || [];
  const placedCgpa = cgpaRows.find((r) => r.placement_status === "Placed");
  const notPlacedCgpa = cgpaRows.find((r) => r.placement_status === "Not Placed");
  const workexYes = (data?.by_work_experience || []).find(
    (w) => w.work_experience === "Yes"
  );
  const workexNo = (data?.by_work_experience || []).find(
    (w) => w.work_experience === "No"
  );

  const optionalFactors = data?.optional_factors || {};
  const corrMatrix = data?.correlation_matrix || {
    labels: [],
    matrix: [],
    placement_correlations: [],
  };
  const topCorrelate = corrMatrix.placement_correlations?.[0];

  const academicComparison = [
    {
      metric: "SSC %",
      placed: placedCgpa?.avg_ssc_percentage ?? 0,
      notPlaced: notPlacedCgpa?.avg_ssc_percentage ?? 0,
    },
    {
      metric: "HSC %",
      placed: placedCgpa?.avg_hsc_percentage ?? 0,
      notPlaced: notPlacedCgpa?.avg_hsc_percentage ?? 0,
    },
    {
      metric: "Degree %",
      placed: placedCgpa?.avg_degree_percentage ?? 0,
      notPlaced: notPlacedCgpa?.avg_degree_percentage ?? 0,
    },
    {
      metric: "MBA %",
      placed: placedCgpa?.avg_mba_percentage ?? 0,
      notPlaced: notPlacedCgpa?.avg_mba_percentage ?? 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-navy-900">Placement Analysis</h2>
        <p className="text-sm text-slate-500">
          Identify factors associated with successful campus placements across
          academics, experience, skills, and specialization
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800 text-sm">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Running placement factor queries and correlation analysis...
        </div>
      ) : !data?.has_data ? (
        <EmptyDatabaseState />
      ) : (
        <>
          {/* Factor Highlight KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <StatCard
              title="Overall Placement Rate"
              value={`${overall.placement_percentage ?? 0}%`}
              subtitle={`${overall.placed_count ?? 0} of ${overall.total_students ?? 0} students`}
              icon={Target}
              variant="blue"
            />
            <StatCard
              title="Avg CGPA (Placed)"
              value={placedCgpa?.avg_cgpa ?? "—"}
              subtitle={`Not Placed Avg: ${notPlacedCgpa?.avg_cgpa ?? "—"}`}
              icon={GraduationCap}
              variant="navy"
            />
            <StatCard
              title="Work Exp: Yes Rate"
              value={`${workexYes?.placement_percentage ?? 0}%`}
              subtitle={`Work Exp: No = ${workexNo?.placement_percentage ?? 0}%`}
              icon={Briefcase}
              variant="blue"
            />
            <StatCard
              title="Top Linear Correlate"
              value={topCorrelate ? topCorrelate.factor : "—"}
              subtitle={
                topCorrelate
                  ? `Pearson r = ${topCorrelate.correlation} with Placed`
                  : "Insufficient numeric variance"
              }
              icon={TrendingUp}
              variant="navy"
            />
          </div>

          {/* 1. CGPA vs Placement Status & Academic Score Comparison */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="1. CGPA versus Placement Status"
              subtitle="Placed vs. Not Placed student counts across CGPA bands"
              badge="Grouped Bar"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.by_cgpa_band || []}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="cgpa_band"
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
                      barSize={26}
                    />
                    <Bar
                      dataKey="not_placed_count"
                      name="Not Placed"
                      fill="#0b1930"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {(data.by_cgpa_band || []).map((band) => (
                  <div
                    key={band.cgpa_band}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-center"
                  >
                    <p className="font-semibold text-navy-900">{band.cgpa_band}</p>
                    <p className="text-brand-700 font-bold mt-0.5 tabular-nums">
                      {band.placement_percentage}% placed
                    </p>
                  </div>
                ))}
              </div>
            </ChartCard>

            <ChartCard
              title="Academic Averages: Placed vs. Not Placed"
              subtitle="Mean SSC, HSC, Degree, and MBA percentages by placement outcome"
              badge="Grouped Bar"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={academicComparison}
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

          {/* 2. Work Experience & Internships vs Placement Status */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="2a. Work Experience versus Placement Status"
              subtitle="Placed vs. Not Placed counts and conversion rates"
              badge="Available"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.by_work_experience || []}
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
                      barSize={36}
                    />
                    <Bar
                      dataKey="not_placed_count"
                      name="Not Placed"
                      fill="#0b1930"
                      radius={[6, 6, 0, 0]}
                      barSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                {(data.by_work_experience || []).map((row) => (
                  <div
                    key={row.work_experience}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <p className="font-semibold text-navy-900">
                      Work Exp: {row.work_experience}
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Rate:{" "}
                      <strong className="text-brand-700">
                        {row.placement_percentage}%
                      </strong>{" "}
                      ({row.placed_count}/{row.total_students})
                    </p>
                  </div>
                ))}
              </div>
            </ChartCard>

            <ChartCard
              title="2b. Internships versus Placement Status"
              subtitle="Placement breakdown by completed internships"
              badge={
                optionalFactors.internships?.available ? "Available" : "Unavailable"
              }
            >
              {optionalFactors.internships?.available ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={optionalFactors.internships.rows}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="band_label"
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
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="placed_count"
                        name="Placed"
                        fill="#2563eb"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="not_placed_count"
                        name="Not Placed"
                        fill="#0b1930"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <UnavailableMetricCard
                  title="Internships Data"
                  columnHint="internships_count"
                />
              )}
            </ChartCard>
          </div>

          {/* 3. Technical Skills & 4. Communication Skills vs Placement Status */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="3. Technical Skills versus Placement Status"
              subtitle="Placement comparison across technical skill score brackets"
              badge={
                optionalFactors.technical_skills?.available
                  ? "Available"
                  : "Unavailable"
              }
            >
              {optionalFactors.technical_skills?.available ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={optionalFactors.technical_skills.rows}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="score_band"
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
                      />
                      <Bar
                        dataKey="not_placed_count"
                        name="Not Placed"
                        fill="#0b1930"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <UnavailableMetricCard
                  title="Technical Skills Score"
                  columnHint="technical_skills_score"
                />
              )}
            </ChartCard>

            <ChartCard
              title="4. Communication Skills versus Placement Status"
              subtitle="Placement comparison across communication score brackets"
              badge={
                optionalFactors.communication_skills?.available
                  ? "Available"
                  : "Unavailable"
              }
            >
              {optionalFactors.communication_skills?.available ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={optionalFactors.communication_skills.rows}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="score_band"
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
                      />
                      <Bar
                        dataKey="not_placed_count"
                        name="Not Placed"
                        fill="#0b1930"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <UnavailableMetricCard
                  title="Communication Skills Score"
                  columnHint="communication_skills_score"
                />
              )}
            </ChartCard>
          </div>

          {/* 5. Specialization & 6. Employability Test Scores vs Placement Status */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="5. Specialization versus Placement Status"
              subtitle="Grouped outcomes and placement percentage across specializations"
              badge="Specialization"
            >
              <div className="h-64 w-full">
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
            </ChartCard>

            <ChartCard
              title="6. Employability Test Scores versus Placement Status"
              subtitle="Grouped placement outcomes across employability score brackets"
              badge="Employability"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.by_employability_band || []}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="test_band"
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
                      fill="#1d4ed8"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                    <Bar
                      dataKey="not_placed_count"
                      name="Not Placed"
                      fill="#0b1930"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          {/* Correlation Heatmap & Ranked Correlation with Placement */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <ChartCard
              title="Feature Correlation Heatmap"
              subtitle="Pearson correlation (r) across all numeric & binary attributes in MySQL"
              badge="Heatmap"
              className="xl:col-span-2"
            >
              {corrMatrix.labels?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-1 text-[11px]">
                    <thead>
                      <tr>
                        <th className="p-1.5 text-left text-slate-500 font-semibold" />
                        {corrMatrix.labels.map((label) => (
                          <th
                            key={label}
                            className="p-1.5 text-center font-semibold text-navy-900 whitespace-nowrap"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {corrMatrix.labels.map((rowLabel, rIdx) => (
                        <tr key={rowLabel}>
                          <td className="p-1.5 font-semibold text-navy-900 whitespace-nowrap">
                            {rowLabel}
                          </td>
                          {corrMatrix.matrix[rIdx].map((val, cIdx) => (
                            <td
                              key={`${rIdx}-${cIdx}`}
                              title={`${rowLabel} vs ${corrMatrix.labels[cIdx]}: r = ${val}`}
                              className={`p-2 rounded-lg text-center font-semibold tabular-nums transition-transform hover:scale-105 ${getHeatmapCellStyle(
                                val
                              )}`}
                            >
                              {val.toFixed(2)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-500">
                  Insufficient data to compute correlation matrix.
                </div>
              )}

              <p className="mt-4 text-[11px] text-slate-500 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                <span>
                  Pearson correlation (<span className="font-mono">r</span>)
                  ranges from -1.0 to +1.0 and measures linear association, not
                  causation.
                </span>
              </p>
            </ChartCard>

            <ChartCard
              title="Correlation with Placement"
              subtitle="Pearson r relative to placement outcome (Placed = 1)"
              badge="Ranked Factors"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={corrMatrix.placement_correlations || []}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 16, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[-1, 1]}
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="factor"
                      width={92}
                      tick={{ fill: "#0b1930", fontSize: 11, fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [`r = ${value}`, "Correlation"]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="correlation" radius={[0, 6, 6, 0]} barSize={20}>
                      {(corrMatrix.placement_correlations || []).map((entry) => (
                        <Cell
                          key={entry.factor}
                          fill={entry.correlation >= 0 ? "#2563eb" : "#0b1930"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          {/* Key Placement Insights */}
          <ChartCard
            title="Key Placement Insights"
            subtitle="Automated observations derived strictly from the active MySQL dataset"
            badge="Correlation ≠ Causation"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(data.key_insights || []).map((insight) => (
                <div
                  key={insight.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-brand-300 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100">
                      <Lightbulb className="h-3 w-3" />
                      {insight.factor}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-navy-900">
                    {insight.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                    {insight.observation}
                  </p>
                  <p className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] text-slate-500 italic">
                    Note: {insight.caveat}
                  </p>
                </div>
              ))}
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
