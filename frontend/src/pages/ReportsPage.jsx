import { useEffect, useState } from "react";
import {
  FileText,
  Download,
  FileSpreadsheet,
  Database,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Filter,
  BarChart3,
  GraduationCap,
  IndianRupee,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Link } from "react-router-dom";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

const REPORT_ICONS = {
  overall: BarChart3,
  academic: GraduationCap,
  factors: TrendingUp,
  salary: IndianRupee,
  ml: Cpu,
};

function fmtPct(val) {
  if (val === null || val === undefined) return "—";
  return `${(Number(val) * 100).toFixed(2)}%`;
}

export default function ReportsPage() {
  const [selectedId, setSelectedId] = useState("overall");
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exportStatus, setExportStatus] = useState(null);
  const [exporting, setExporting] = useState(null);

  // Filtered student records export controls
  const [filterSpec, setFilterSpec] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterWorkex, setFilterWorkex] = useState("All");
  const [filterMinScore, setFilterMinScore] = useState("");
  const [filterMaxScore, setFilterMaxScore] = useState("");
  const [filterSearch, setFilterSearch] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .getReportsSummary()
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load reports from MySQL.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadCsv = async () => {
    setExporting("csv");
    setError(null);
    setExportStatus(null);
    try {
      const filename = await apiClient.downloadReportCsv(selectedId);
      setExportStatus(`Downloaded CSV report: ${filename}`);
    } catch (err) {
      setError(err.message || "CSV download failed.");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting("pdf");
    setError(null);
    setExportStatus(null);
    try {
      const filename = await apiClient.downloadReportPdf(selectedId);
      setExportStatus(`Downloaded formatted PDF report: ${filename}`);
    } catch (err) {
      setError(err.message || "PDF download failed.");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadStudents = async () => {
    setExporting("students");
    setError(null);
    setExportStatus(null);
    try {
      const filename = await apiClient.downloadFilteredStudentsCsv({
        search: filterSearch,
        specialization: filterSpec,
        status: filterStatus,
        workExperience: filterWorkex,
        minScore: filterMinScore,
        maxScore: filterMaxScore,
      });
      setExportStatus(`Downloaded filtered student records: ${filename}`);
    } catch (err) {
      setError(err.message || "Student records export failed.");
    } finally {
      setExporting(null);
    }
  };

  const reportTypes = bundle?.report_types || [];
  const selectedMeta =
    reportTypes.find((r) => r.id === selectedId) || reportTypes[0];

  const ds = bundle?.dataset_summary;
  const kpis = bundle?.overview?.kpis || {};
  const placement = bundle?.placement || {};
  const salary = bundle?.salary || {};
  const cohort = bundle?.cohort_summary || {};
  const ml = bundle?.ml || {};
  const specializations = ["All", ...(bundle?.filter_options?.specializations || [])];

  return (
    <div className="space-y-6">
      {/* Header & Export Buttons */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Reports &amp; Exports</h2>
          <p className="text-sm text-slate-500">
            Generate structured analytics reports and export formatted CSV, PDF,
            and filtered student datasets from MySQL
          </p>
        </div>

        {bundle?.has_data && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={exporting !== null || (selectedId === "ml" && !ml.trained)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-brand-600" />
              <span>
                {exporting === "csv" ? "Generating CSV..." : "Download CSV"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {exporting === "pdf" ? "Generating PDF..." : "Download PDF"}
              </span>
            </button>
          </div>
        )}
      </div>

      {exportStatus && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-3 text-emerald-900 text-xs sm:text-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{exportStatus}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800 text-sm">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Compiling live MySQL &amp; ML report data...
        </div>
      ) : !bundle?.has_data ? (
        <EmptyDatabaseState />
      ) : (
        <>
          {/* Dataset Summary Strip */}
          {ds && (
            <div className="rounded-2xl bg-navy-900 text-white p-5 shadow-card grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-slate-400">Active Dataset</p>
                <p className="mt-1 font-semibold text-white truncate">
                  {ds.filename}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Stored Records</p>
                <p className="mt-1 font-bold text-brand-300 tabular-nums">
                  {ds.processed_row_count} (Raw: {ds.raw_row_count})
                </p>
              </div>
              <div>
                <p className="text-slate-400">Duplicates Removed</p>
                <p className="mt-1 font-semibold tabular-nums">
                  {ds.duplicate_count}
                </p>
              </div>
              <div>
                <p className="text-slate-400">ML Status</p>
                <p className="mt-1 font-semibold text-brand-300">
                  {ml.trained ? ml.best_model_name : "Not trained yet"}
                </p>
              </div>
            </div>
          )}

          {/* 5 Report Types + Active Report Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: 5 Report Selector Cards */}
            <div className="space-y-3">
              {reportTypes.map((report, idx) => {
                const isSelected = selectedId === report.id;
                const Icon = REPORT_ICONS[report.id] || FileText;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => setSelectedId(report.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all duration-150 ${
                      isSelected
                        ? "bg-navy-900 text-white border-navy-900 shadow-card-hover"
                        : "bg-white text-navy-900 border-slate-200 hover:border-brand-300 shadow-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isSelected
                            ? "bg-brand-600 text-white"
                            : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        Report 0{idx + 1}
                      </span>
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? "text-brand-300" : "text-slate-400"
                        }`}
                      />
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold">
                      {report.title}
                    </h3>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isSelected ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {report.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right: Backend-Generated Report Preview */}
            <ChartCard
              title={selectedMeta?.title || "Report Preview"}
              subtitle={selectedMeta?.subtitle}
              badge="Backend Generated"
              className="lg:col-span-2"
            >
              {/* 1. Overall Placement Report */}
              {selectedId === "overall" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Total Students</p>
                      <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                        {kpis.total_students}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-100">
                      <p className="text-brand-700">Placed / Rate</p>
                      <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                        {kpis.total_placed} ({kpis.placement_percentage}%)
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Avg / Max Salary</p>
                      <p className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
                        {kpis.average_salary_lpa} / {kpis.highest_salary_lpa} LPA
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                          <th className="pb-2.5 pr-3">Specialization</th>
                          <th className="pb-2.5 pr-3 text-right">Placed</th>
                          <th className="pb-2.5 pr-3 text-right">Not Placed</th>
                          <th className="pb-2.5 pr-3 text-right">Rate</th>
                          <th className="pb-2.5 text-right">Avg CGPA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(placement.by_specialization || []).map((row) => (
                          <tr key={row.specialization} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-semibold text-navy-900">
                              {row.specialization}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.placed_count}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.not_placed_count}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold text-brand-700 tabular-nums">
                              {row.placement_percentage}%
                            </td>
                            <td className="py-2.5 text-right tabular-nums">
                              {row.avg_cgpa}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 2. Student Academic Performance Report */}
              {selectedId === "academic" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Mean CGPA</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {cohort.mean_cgpa}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Mean Degree %</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {cohort.mean_degree_percentage}%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Mean MBA %</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {cohort.mean_mba_percentage}%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Mean E-Test %</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {cohort.mean_etest_percentage}%
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                          <th className="pb-2.5 pr-3">Academic Band</th>
                          <th className="pb-2.5 pr-3 text-right">Students</th>
                          <th className="pb-2.5 pr-3 text-right">Placed</th>
                          <th className="pb-2.5 pr-3 text-right">Rate</th>
                          <th className="pb-2.5 text-right">Avg CGPA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(placement.by_academic_performance || []).map((row) => (
                          <tr key={row.performance_band} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-semibold text-navy-900">
                              {row.performance_band}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.total_students}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.placed_count}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold text-brand-700 tabular-nums">
                              {row.placement_percentage}%
                            </td>
                            <td className="py-2.5 text-right tabular-nums">
                              {row.avg_cgpa}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 3. Placement Factor Analysis Report */}
              {selectedId === "factors" && (
                <div className="space-y-5">
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={placement.correlation_matrix?.placement_correlations || []}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="factor"
                          tick={{ fill: "#475569", fontSize: 11 }}
                          axisLine={{ stroke: "#cbd5e1" }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          tick={{ fill: "#64748b", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(val) => [`r = ${val}`, "Pearson Correlation"]}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Bar
                          dataKey="correlation"
                          name="Pearson r with Placed"
                          fill="#2563eb"
                          radius={[6, 6, 0, 0]}
                          barSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2.5">
                    {(placement.key_insights || []).slice(0, 4).map((ins) => (
                      <div
                        key={ins.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <p className="font-semibold text-navy-900">
                          [{ins.factor}] {ins.title}
                        </p>
                        <p className="mt-1 text-slate-600">{ins.observation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Salary Analysis Report */}
              {selectedId === "salary" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-brand-50/70 border border-brand-100">
                      <p className="text-brand-700">Average CTC</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {salary.summary?.avg_salary_lpa ?? 0} LPA
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Median CTC</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {salary.summary?.median_salary_lpa ?? 0} LPA
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Highest CTC</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {salary.summary?.max_salary_lpa ?? 0} LPA
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <p className="text-slate-500">Lowest CTC</p>
                      <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                        {salary.summary?.min_salary_lpa ?? 0} LPA
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                          <th className="pb-2.5 pr-3">Specialization</th>
                          <th className="pb-2.5 pr-3 text-right">Placed</th>
                          <th className="pb-2.5 pr-3 text-right">Avg (LPA)</th>
                          <th className="pb-2.5 pr-3 text-right">Median (LPA)</th>
                          <th className="pb-2.5 text-right">Max (LPA)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(salary.by_specialization || []).map((row) => (
                          <tr key={row.specialization} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-semibold text-navy-900">
                              {row.specialization}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.placed_students}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold text-brand-700 tabular-nums">
                              {row.avg_salary_lpa}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {row.median_salary_lpa}
                            </td>
                            <td className="py-2.5 text-right tabular-nums">
                              {row.max_salary_lpa}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. Machine Learning Model Performance Report */}
              {selectedId === "ml" && (
                <div>
                  {!ml.trained ? (
                    <div className="py-10 text-center space-y-3">
                      <Cpu className="h-8 w-8 text-slate-400 mx-auto" />
                      <p className="text-sm font-semibold text-navy-900">
                        No Trained ML Models Found
                      </p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Train Logistic Regression, Decision Tree, and Random
                        Forest on the Placement Prediction page to generate this
                        report.
                      </p>
                      <Link
                        to="/placement-prediction"
                        className="inline-flex px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                      >
                        Go to Placement Prediction
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-100 text-xs text-navy-900 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Selected Best Model:{" "}
                          <strong className="text-brand-700">
                            {ml.best_model_name}
                          </strong>
                        </span>
                        <span>
                          Train: {ml.dataset_summary?.train_records} | Test:{" "}
                          {ml.dataset_summary?.test_records}
                        </span>
                      </div>

                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={(ml.models_comparison || []).map((m) => ({
                              model: m.model_name,
                              Accuracy: Number((m.accuracy * 100).toFixed(2)),
                              Precision: Number((m.precision * 100).toFixed(2)),
                              Recall: Number((m.recall * 100).toFixed(2)),
                              "F1-Score": Number((m.f1_score * 100).toFixed(2)),
                            }))}
                            margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="model"
                              tick={{ fill: "#475569", fontSize: 11 }}
                              axisLine={{ stroke: "#cbd5e1" }}
                              tickLine={false}
                            />
                            <YAxis
                              domain={[0, 100]}
                              unit="%"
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
                            <Legend wrapperStyle={{ fontSize: "11px" }} />
                            <Bar dataKey="Accuracy" fill="#0b1930" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="Precision" fill="#2563eb" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="Recall" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="F1-Score" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                              <th className="pb-2 pr-3">Model</th>
                              <th className="pb-2 pr-3 text-right">Accuracy</th>
                              <th className="pb-2 pr-3 text-right">Precision</th>
                              <th className="pb-2 pr-3 text-right">Recall</th>
                              <th className="pb-2 text-right">F1-Score</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(ml.models_comparison || []).map((m) => (
                              <tr key={m.model_name}>
                                <td className="py-2 pr-3 font-semibold text-navy-900">
                                  {m.model_name}
                                </td>
                                <td className="py-2 pr-3 text-right tabular-nums">
                                  {fmtPct(m.accuracy)}
                                </td>
                                <td className="py-2 pr-3 text-right tabular-nums">
                                  {fmtPct(m.precision)}
                                </td>
                                <td className="py-2 pr-3 text-right tabular-nums">
                                  {fmtPct(m.recall)}
                                </td>
                                <td className="py-2 text-right font-bold text-brand-700 tabular-nums">
                                  {fmtPct(m.f1_score)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ChartCard>
          </div>

          {/* Filtered Student Records Export Section */}
          <ChartCard
            title="Download Filtered Student Records"
            subtitle="Export matching records from MySQL as a clean CSV file"
            badge="Custom CSV Export"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Specialization
                </label>
                <select
                  value={filterSpec}
                  onChange={(e) => setFilterSpec(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                >
                  {specializations.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec === "All" ? "All Specializations" : spec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Placement Status
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                >
                  <option value="All">All Statuses</option>
                  <option value="Placed">Placed</option>
                  <option value="Not Placed">Not Placed</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Work Experience
                </label>
                <select
                  value={filterWorkex}
                  onChange={(e) => setFilterWorkex(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                >
                  <option value="All">All Experience</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Min Degree %
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Min (e.g. 60)"
                  value={filterMinScore}
                  onChange={(e) => setFilterMinScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Max Degree %
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Max (e.g. 90)"
                  value={filterMaxScore}
                  onChange={(e) => setFilterMaxScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Search Keyword
                </label>
                <input
                  type="text"
                  placeholder="Code / branch..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900"
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Filter className="h-4 w-4 text-brand-600" />
                <span>
                  Exports all matching MySQL student rows with academic, skill,
                  placement, and salary fields.
                </span>
              </div>

              <button
                type="button"
                onClick={handleDownloadStudents}
                disabled={exporting !== null}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                <Database className="h-4 w-4 text-brand-300" />
                <span>
                  {exporting === "students"
                    ? "Exporting CSV..."
                    : "Download Filtered Student Records"}
                </span>
              </button>
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
