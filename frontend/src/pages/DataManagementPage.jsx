import { useCallback, useEffect, useRef, useState } from "react";
import {
  Database,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Trash2,
  FileSpreadsheet,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import { apiClient } from "../api/client";

const PAGE_SIZE = 15;

export default function DataManagementPage() {
  const fileInputRef = useRef(null);

  const [datasetState, setDatasetState] = useState(null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [pageOffset, setPageOffset] = useState(0);

  // Upload & inspection workflow state
  const [selectedFile, setSelectedFile] = useState(null);
  const [inspection, setInspection] = useState(null);
  const [columnMapping, setColumnMapping] = useState({});
  const [replaceMode, setReplaceMode] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [validationDetails, setValidationDetails] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const fetchCurrentDataset = useCallback(async (offset = 0) => {
    setLoadingCurrent(true);
    try {
      const data = await apiClient.getCurrentDataset(PAGE_SIZE, offset);
      setDatasetState(data);
      setPageOffset(offset);
    } catch (err) {
      setErrorMessage(err.message || "Unable to fetch dataset status from Flask API.");
    } finally {
      setLoadingCurrent(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentDataset(0);
  }, [fetchCurrentDataset]);

  const handleFileSelected = async (file) => {
    if (!file) return;
    setErrorMessage(null);
    setValidationDetails(null);
    setSuccessMessage(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setErrorMessage("Please select a valid .csv file.");
      return;
    }

    setSelectedFile(file);
    setInspecting(true);
    try {
      const result = await apiClient.inspectDataset(file);
      setInspection(result);
      setColumnMapping(result.suggested_mapping || {});
    } catch (err) {
      setInspection(null);
      setErrorMessage(err.message || "Failed to inspect CSV file.");
    } finally {
      setInspecting(false);
    }
  };

  const handleMappingChange = (canonicalField, csvCol) => {
    setColumnMapping((prev) => ({
      ...prev,
      [canonicalField]: csvCol || null,
    }));
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;
    setSubmitting(true);
    setErrorMessage(null);
    setValidationDetails(null);
    setSuccessMessage(null);

    try {
      const result = await apiClient.uploadDataset({
        file: selectedFile,
        columnMapping,
        replace: replaceMode,
      });
      setDatasetState(result);
      setPageOffset(0);
      setSelectedFile(null);
      setInspection(null);
      setSuccessMessage(
        `Successfully processed "${result.dataset.filename}" (${result.dataset.processed_row_count} records stored in MySQL).`
      );
    } catch (err) {
      setErrorMessage(err.message || "Upload failed.");
      if (err.details) {
        setValidationDetails(err.details);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadDefaultKaggle = async () => {
    setSubmitting(true);
    setErrorMessage(null);
    setValidationDetails(null);
    setSuccessMessage(null);

    try {
      const result = await apiClient.loadDefaultDataset();
      setDatasetState(result);
      setPageOffset(0);
      setSelectedFile(null);
      setInspection(null);
      setSuccessMessage(
        `Loaded primary Kaggle dataset "${result.dataset.filename}" (${result.dataset.processed_row_count} records stored in MySQL).`
      );
    } catch (err) {
      setErrorMessage(err.message || "Failed to load default dataset.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplaceClick = () => {
    setReplaceMode(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    fileInputRef.current?.click();
  };

  const handleClearDataset = async () => {
    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await apiClient.clearCurrentDataset();
      setDatasetState({ has_dataset: false, dataset: null, preview: [], total_stored_records: 0 });
      setSuccessMessage("Cleared stored dataset records from MySQL.");
    } catch (err) {
      setErrorMessage(err.message || "Failed to clear dataset.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeDataset = datasetState?.dataset;
  const stats = activeDataset?.statistics;
  const summary = stats?.summary;
  const previewRows = datasetState?.preview || [];
  const totalStored = datasetState?.total_stored_records || 0;

  const missingRequiredFields =
    inspection?.schema_fields
      ?.filter((f) => f.required && !columnMapping[f.field])
      .map((f) => f.label) || [];

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Data Management</h2>
          <p className="text-sm text-slate-500">
            Upload, map, validate, and preprocess Kaggle Campus Recruitment CSV
            datasets with Pandas &amp; MySQL persistence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDefaultKaggle}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-300" />
            Load Kaggle Sample CSV
          </button>

          {activeDataset && (
            <>
              <button
                type="button"
                onClick={handleReplaceClick}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace Dataset
              </button>
              <button
                type="button"
                onClick={handleClearDataset}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-medium">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2 text-rose-900">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">{errorMessage}</p>
              {validationDetails?.errors?.length > 0 && (
                <ul className="mt-1.5 list-disc list-inside text-xs text-rose-700 space-y-0.5">
                  {validationDetails.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload & Column Mapping Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Upload CSV Dataset"
          subtitle="Supports Kaggle Campus Recruitment & custom header variants"
          badge="Pandas Pipeline"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelected(file);
              e.target.value = "";
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileSelected(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-7 text-center transition-all ${
              isDragging
                ? "border-brand-500 bg-brand-50/70"
                : "border-slate-300 bg-slate-50/80 hover:border-brand-400 hover:bg-brand-50/30"
            }`}
          >
            <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3 border border-brand-100">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-navy-900">
              {selectedFile ? selectedFile.name : "Click or drop a CSV file here"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {inspecting
                ? "Inspecting CSV headers..."
                : "Auto-detects columns, validates types, and saves to MySQL"}
            </p>
            {selectedFile && (
              <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white border border-slate-200 text-navy-900">
                <FileSpreadsheet className="h-3.5 w-3.5 text-brand-600" />
                {(selectedFile.size / 1024).toFixed(1)} KB
              </span>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between text-xs bg-slate-50 rounded-xl p-3 border border-slate-200/70">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-navy-900">
              <input
                type="checkbox"
                checked={replaceMode}
                onChange={(e) => setReplaceMode(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Replace existing MySQL dataset</span>
            </label>
          </div>
        </ChartCard>

        {/* Interactive Column Mapping Panel */}
        <ChartCard
          title="Column Mapping & Validation"
          subtitle={
            inspection
              ? `Detected ${inspection.columns_count} columns across ${inspection.raw_row_count} raw rows in ${inspection.filename}`
              : "Select a CSV file to review or customize header-to-schema mappings"
          }
          badge={inspection ? "Ready to Map" : "Waiting for CSV"}
          className="lg:col-span-2"
        >
          {!inspection ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-600">
                No pending CSV selected for inspection.
              </p>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                Upload a CSV file on the left (or click &ldquo;Load Kaggle Sample CSV&rdquo;) to inspect columns, map non-standard headers, validate types, and store records in MySQL.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {missingRequiredFields.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Missing required mappings:{" "}
                    <strong>{missingRequiredFields.join(", ")}</strong>. Select matching CSV columns below before saving.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {inspection.schema_fields.map((field) => {
                  const currentVal = columnMapping[field.field] || "";
                  return (
                    <div
                      key={field.field}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-navy-900">
                          {field.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            field.required
                              ? "bg-brand-50 text-brand-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {field.required ? "Required" : "Optional"}
                        </span>
                      </div>

                      <select
                        value={currentVal}
                        onChange={(e) =>
                          handleMappingChange(field.field, e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-navy-900 focus:outline-none focus:border-brand-500"
                      >
                        <option value="">-- Not Mapped --</option>
                        {inspection.csv_columns.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setInspection(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleUploadSubmit}
                  disabled={submitting || missingRequiredFields.length > 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>
                    {submitting
                      ? "Processing & Saving..."
                      : "Validate, Preprocess & Save to MySQL"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Stored Dataset Analytics & Diagnostics */}
      {loadingCurrent ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading active dataset from MySQL...
        </div>
      ) : !activeDataset ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <Database className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-semibold text-navy-900">
            No Dataset Currently Stored in MySQL
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Upload a Kaggle Campus Recruitment CSV file or click &ldquo;Load Kaggle Sample CSV&rdquo; above to run Pandas validation, preprocessing, and MySQL persistence.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <StatCard
              title="Total Student Records"
              value={totalStored.toLocaleString()}
              subtitle={`Raw CSV rows: ${activeDataset.raw_row_count}`}
              icon={Database}
              variant="navy"
            />
            <StatCard
              title="Missing Values Detected"
              value={summary?.total_missing_cells ?? 0}
              subtitle="Handled via Pandas preprocessing"
              icon={AlertTriangle}
              variant="blue"
            />
            <StatCard
              title="Duplicate Records"
              value={activeDataset.duplicate_count}
              subtitle="Removed before MySQL storage"
              icon={FileSpreadsheet}
              variant="navy"
            />
            <StatCard
              title="Placement Rate"
              value={`${summary?.placement_rate ?? 0}%`}
              subtitle={`${summary?.placed_count ?? 0} placed • Avg ${summary?.avg_salary_lpa ?? 0} LPA`}
              icon={CheckCircle2}
              variant="blue"
            />
          </div>

          {/* Warnings + Missing Values + Specialization Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Missing Values Report */}
            <ChartCard
              title="Missing Values Report"
              subtitle={`Detected in ${activeDataset.filename} prior to imputation`}
              badge="Quality Check"
            >
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="pb-2 pr-3">Field</th>
                      <th className="pb-2 pr-3 text-right">Missing</th>
                      <th className="pb-2 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeDataset.missing_values.map((mv) => (
                      <tr key={mv.field} className="hover:bg-slate-50">
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-navy-900">{mv.label}</p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {mv.source_column}
                          </p>
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                          <span
                            className={
                              mv.missing_count > 0
                                ? "text-amber-700"
                                : "text-slate-600"
                            }
                          >
                            {mv.missing_count}
                          </span>
                        </td>
                        <td className="py-2 text-right tabular-nums text-slate-500">
                          {mv.missing_pct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChartCard>

            {/* Specialization Breakdown Chart */}
            <ChartCard
              title="Processed Specialization Breakdown"
              subtitle="Placed vs. Not Placed counts stored in MySQL"
              badge={`${activeDataset.columns_count} CSV Columns`}
              className="xl:col-span-2"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats?.breakdowns?.specialization || []}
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
                    <Bar
                      dataKey="placed"
                      name="Placed"
                      stackId="a"
                      fill="#2563eb"
                    />
                    <Bar
                      dataKey="not_placed"
                      name="Not Placed"
                      stackId="a"
                      fill="#0b1930"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {activeDataset.validation_report?.warnings?.length > 0 && (
                <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-navy-900">
                    Preprocessing Notes:
                  </p>
                  {activeDataset.validation_report.warnings.map((w, idx) => (
                    <p key={idx}>• {w}</p>
                  ))}
                </div>
              )}
            </ChartCard>
          </div>

          {/* Numeric Dataset Statistics (Pandas describe) */}
          <ChartCard
            title="Dataset Descriptive Statistics"
            subtitle="Computed via Pandas & NumPy across processed numeric features"
            badge="Pandas Statistics"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Feature</th>
                    <th className="pb-3 pr-4 text-right">Count</th>
                    <th className="pb-3 pr-4 text-right">Mean</th>
                    <th className="pb-3 pr-4 text-right">Std Dev</th>
                    <th className="pb-3 pr-4 text-right">Min</th>
                    <th className="pb-3 pr-4 text-right">25%</th>
                    <th className="pb-3 pr-4 text-right">Median</th>
                    <th className="pb-3 pr-4 text-right">75%</th>
                    <th className="pb-3 text-right">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(stats?.numeric_stats || []).map((row) => (
                    <tr key={row.field} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-semibold text-navy-900">
                        {row.label}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                        {row.count}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-brand-700">
                        {row.mean}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                        {row.std}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                        {row.min}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                        {row.p25}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-medium tabular-nums text-navy-900">
                        {row.median}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                        {row.p75}
                      </td>
                      <td className="py-2.5 text-right font-medium tabular-nums text-navy-900">
                        {row.max}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartCard>

          {/* MySQL-Backed Dataset Preview Table */}
          <ChartCard
            title="Processed Dataset Preview (MySQL)"
            subtitle={`Showing records ${pageOffset + 1}–${Math.min(
              pageOffset + previewRows.length,
              totalStored
            )} of ${totalStored} stored rows`}
            badge={activeDataset.filename}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-3">Code</th>
                    <th className="pb-3 pr-3">Gender</th>
                    <th className="pb-3 pr-3">SSC %</th>
                    <th className="pb-3 pr-3">HSC %</th>
                    <th className="pb-3 pr-3">Degree %</th>
                    <th className="pb-3 pr-3">Work Exp</th>
                    <th className="pb-3 pr-3">Specialization</th>
                    <th className="pb-3 pr-3">MBA %</th>
                    <th className="pb-3 pr-3">E-Test %</th>
                    <th className="pb-3 pr-3">Status</th>
                    <th className="pb-3 text-right">Salary (LPA)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">
                        {row.student_code}
                      </td>
                      <td className="py-2.5 pr-3 text-navy-900 font-medium">
                        {row.gender}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.ssc_percentage}%</td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.hsc_percentage}%</td>
                      <td className="py-2.5 pr-3 tabular-nums font-medium">
                        {row.degree_percentage}%
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            row.work_experience === "Yes"
                              ? "bg-navy-50 text-navy-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {row.work_experience}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {row.specialization}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.mba_percentage}%</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {row.employability_test_percentage}%
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            row.placement_status === "Placed"
                              ? "bg-brand-50 text-brand-700 border border-brand-100"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}
                        >
                          {row.placement_status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums text-navy-900">
                        {row.salary_package_lpa !== null
                          ? `${Number(row.salary_package_lpa).toFixed(2)} LPA`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Page {Math.floor(pageOffset / PAGE_SIZE) + 1} of{" "}
                {Math.max(1, Math.ceil(totalStored / PAGE_SIZE))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageOffset === 0}
                  onClick={() =>
                    fetchCurrentDataset(Math.max(0, pageOffset - PAGE_SIZE))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-navy-900 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pageOffset + PAGE_SIZE >= totalStored}
                  onClick={() => fetchCurrentDataset(pageOffset + PAGE_SIZE)}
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
