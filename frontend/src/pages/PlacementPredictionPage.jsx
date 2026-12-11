import { useCallback, useEffect, useState } from "react";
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
import {
  Sparkles,
  Cpu,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Award,
  Target,
  Activity,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import StatCard from "../components/StatCard";
import ChartCard from "../components/ChartCard";
import EmptyDatabaseState from "../components/EmptyDatabaseState";
import { apiClient } from "../api/client";

const DEFAULT_FORM = {
  ssc_percentage: "72.0",
  hsc_percentage: "70.0",
  degree_percentage: "71.5",
  mba_percentage: "64.0",
  employability_test_percentage: "76.0",
  work_experience: "Yes",
  specialization: "Mkt&Fin",
};

const NUMERIC_FIELD_META = [
  {
    key: "ssc_percentage",
    label: "Secondary Education Percentage (SSC %)",
    placeholder: "e.g., 72.5",
  },
  {
    key: "hsc_percentage",
    label: "Higher Secondary Percentage (HSC %)",
    placeholder: "e.g., 70.0",
  },
  {
    key: "degree_percentage",
    label: "Degree Percentage (%)",
    placeholder: "e.g., 71.5",
  },
  {
    key: "mba_percentage",
    label: "MBA Percentage (%)",
    placeholder: "e.g., 64.0",
  },
  {
    key: "employability_test_percentage",
    label: "Employability Test Score (%)",
    placeholder: "e.g., 76.0",
  },
];

function fmtPct(val) {
  if (val === null || val === undefined) return "—";
  return `${(Number(val) * 100).toFixed(2)}%`;
}

export default function PlacementPredictionPage() {
  const [mlStatus, setMlStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState(null);

  const [formState, setFormState] = useState(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [prediction, setPrediction] = useState(null);

  const syncDefaultsWithMetadata = useCallback((meta) => {
    const specs =
      meta?.categorical_options?.specializations || meta?.specializations || [];
    const workexOpts = meta?.categorical_options?.work_experience || [];
    setFormState((prev) => ({
      ...prev,
      specialization:
        specs.length > 0 && !specs.includes(prev.specialization)
          ? specs[0]
          : prev.specialization,
      work_experience:
        workexOpts.length > 0 && !workexOpts.includes(prev.work_experience)
          ? workexOpts[0]
          : prev.work_experience,
    }));
  }, []);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getMlStatus();
      setMlStatus(res);
      syncDefaultsWithMetadata(res);
    } catch (err) {
      setError(err.message || "Unable to fetch ML model status.");
    } finally {
      setLoading(false);
    }
  }, [syncDefaultsWithMetadata]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleTrain = async () => {
    setTraining(true);
    setError(null);
    setPrediction(null);
    setFieldErrors({});
    try {
      const res = await apiClient.trainMlModels();
      setMlStatus(res);
      syncDefaultsWithMetadata(res);
    } catch (err) {
      setError(err.message || "Failed to train Scikit-learn models.");
    } finally {
      setTraining(false);
    }
  };

  const supportedFeatures = mlStatus?.features_used || [];
  const specializations =
    mlStatus?.categorical_options?.specializations ||
    mlStatus?.specializations ||
    [];
  const workexOptions =
    mlStatus?.categorical_options?.work_experience || ["Yes", "No"];

  const validateForm = () => {
    const errs = {};
    for (const fieldMeta of NUMERIC_FIELD_META) {
      if (
        supportedFeatures.length > 0 &&
        !supportedFeatures.includes(fieldMeta.key)
      ) {
        continue;
      }
      const raw = String(formState[fieldMeta.key] ?? "").trim();
      if (!raw) {
        errs[fieldMeta.key] = "This field is required.";
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errs[fieldMeta.key] = "Please enter a valid number.";
        continue;
      }
      if (num < 0 || num > 100) {
        errs[fieldMeta.key] = "Score must be between 0 and 100.";
      }
    }

    if (
      (supportedFeatures.length === 0 ||
        supportedFeatures.includes("work_experience")) &&
      !String(formState.work_experience || "").trim()
    ) {
      errs.work_experience = "Please select work experience.";
    }

    if (
      (supportedFeatures.length === 0 ||
        supportedFeatures.includes("specialization")) &&
      !String(formState.specialization || "").trim()
    ) {
      errs.specialization = "Please select a specialization.";
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setError(null);
    if (!validateForm()) return;

    setPredicting(true);
    try {
      const payload = {};
      for (const fieldMeta of NUMERIC_FIELD_META) {
        if (
          supportedFeatures.length === 0 ||
          supportedFeatures.includes(fieldMeta.key)
        ) {
          payload[fieldMeta.key] = Number(formState[fieldMeta.key]);
        }
      }
      if (
        supportedFeatures.length === 0 ||
        supportedFeatures.includes("work_experience")
      ) {
        payload.work_experience = formState.work_experience;
      }
      if (
        supportedFeatures.length === 0 ||
        supportedFeatures.includes("specialization")
      ) {
        payload.specialization = formState.specialization;
      }

      const res = await apiClient.predictPlacement(payload);
      setPrediction(res);
      if (res.recent_predictions) {
        setMlStatus((prev) =>
          prev ? { ...prev, recent_predictions: res.recent_predictions } : prev
        );
      }
    } catch (err) {
      setError(err.message || "Prediction request failed.");
    } finally {
      setPredicting(false);
    }
  };

  const handleChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleReset = () => {
    setFormState({
      ...DEFAULT_FORM,
      specialization: specializations[0] || DEFAULT_FORM.specialization,
      work_experience: workexOptions[0] || DEFAULT_FORM.work_experience,
    });
    setFieldErrors({});
    setPrediction(null);
    setError(null);
  };

  const bestMetrics = mlStatus?.best_model_metrics;
  const comparisonChartData = (mlStatus?.models_comparison || []).map((m) => ({
    model: m.model_name,
    Accuracy: Number((m.accuracy * 100).toFixed(2)),
    Precision: Number((m.precision * 100).toFixed(2)),
    Recall: Number((m.recall * 100).toFixed(2)),
    "F1-Score": Number((m.f1_score * 100).toFixed(2)),
  }));

  const cm = bestMetrics?.confusion_matrix;
  const isPlacedPrediction = prediction?.predicted_status === "Placed";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900">
            Placement Prediction
          </h2>
          <p className="text-sm text-slate-500">
            Predict student placement likelihood using the trained Scikit-learn
            pipeline and review model evaluation metrics
          </p>
        </div>

        {mlStatus?.trained && (
          <button
            type="button"
            onClick={handleTrain}
            disabled={training}
            className="inline-flex items-center gap-2 self-start px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${training ? "animate-spin" : ""}`} />
            <span>{training ? "Retraining Models..." : "Retrain Models"}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800 text-sm">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading saved Scikit-learn pipeline and model evaluation metrics...
        </div>
      ) : !mlStatus?.trained ? (
        !mlStatus?.has_mysql_data ? (
          <EmptyDatabaseState
            title="Dataset Required Before Training ML Models"
            description="Upload a Campus Recruitment CSV or load the sample dataset in Data Management first so Scikit-learn can train on actual MySQL records."
          />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-card">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4 border border-brand-100">
              <Cpu className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">
              ML Models Not Trained Yet
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-xl mx-auto">
              Train Logistic Regression, Decision Tree, and Random Forest on the
              pre-placement features stored in MySQL using a stratified 80/20
              split (excluding salary to avoid data leakage).
            </p>
            <button
              type="button"
              onClick={handleTrain}
              disabled={training}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {training ? "Training & Evaluating..." : "Train Models Now"}
              </span>
            </button>
          </div>
        )
      ) : (
        <>
          {/* Data Leakage Prevention Banner */}
          <div className="rounded-2xl border border-brand-200/80 bg-brand-50/70 p-4 flex items-start gap-3 text-xs sm:text-sm text-navy-900">
            <ShieldCheck className="h-5 w-5 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">
                Leakage-Free Stratified Pipeline:
              </span>{" "}
              Trained on{" "}
              <strong>{mlStatus.dataset_summary?.train_records}</strong> rows and
              evaluated on{" "}
              <strong>{mlStatus.dataset_summary?.test_records}</strong> held-out
              test rows ({mlStatus.dataset_summary?.stratified_split}). Only
              pre-placement features supported by the training dataset are
              included in the prediction form.
            </div>
          </div>

          {/* Interactive Prediction Form + Professional Result Card */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Student Input Form */}
            <ChartCard
              title="Student Input Form"
              subtitle="Enter student academic & work experience details supported by the trained model"
              badge={`${supportedFeatures.length} Model Features`}
              className="lg:col-span-3"
            >
              <form noValidate onSubmit={handlePredict} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {NUMERIC_FIELD_META.filter(
                    (f) =>
                      supportedFeatures.length === 0 ||
                      supportedFeatures.includes(f.key)
                  ).map((field) => {
                    const hasErr = Boolean(fieldErrors[field.key]);
                    return (
                      <div key={field.key}>
                        <label
                          htmlFor={field.key}
                          className="block text-xs font-semibold text-navy-900 mb-1.5"
                        >
                          {field.label}
                        </label>
                        <input
                          id={field.key}
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          placeholder={field.placeholder}
                          value={formState[field.key]}
                          onChange={(e) =>
                            handleChange(field.key, e.target.value)
                          }
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium text-navy-900 focus:outline-none focus:bg-white transition-colors ${
                            hasErr
                              ? "border-rose-400 bg-rose-50/50 focus:border-rose-500"
                              : "border-slate-200 bg-slate-50 focus:border-brand-500"
                          }`}
                        />
                        {hasErr && (
                          <p className="mt-1 text-[11px] font-medium text-rose-600">
                            {fieldErrors[field.key]}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {(supportedFeatures.length === 0 ||
                    supportedFeatures.includes("work_experience")) && (
                    <div>
                      <label
                        htmlFor="work_experience"
                        className="block text-xs font-semibold text-navy-900 mb-1.5"
                      >
                        Work Experience
                      </label>
                      <select
                        id="work_experience"
                        value={formState.work_experience}
                        onChange={(e) =>
                          handleChange("work_experience", e.target.value)
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium text-navy-900 focus:outline-none focus:bg-white ${
                          fieldErrors.work_experience
                            ? "border-rose-400 bg-rose-50/50"
                            : "border-slate-200 bg-slate-50 focus:border-brand-500"
                        }`}
                      >
                        {workexOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.work_experience && (
                        <p className="mt-1 text-[11px] font-medium text-rose-600">
                          {fieldErrors.work_experience}
                        </p>
                      )}
                    </div>
                  )}

                  {(supportedFeatures.length === 0 ||
                    supportedFeatures.includes("specialization")) && (
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="specialization"
                        className="block text-xs font-semibold text-navy-900 mb-1.5"
                      >
                        Specialization
                      </label>
                      <select
                        id="specialization"
                        value={formState.specialization}
                        onChange={(e) =>
                          handleChange("specialization", e.target.value)
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium text-navy-900 focus:outline-none focus:bg-white ${
                          fieldErrors.specialization
                            ? "border-rose-400 bg-rose-50/50"
                            : "border-slate-200 bg-slate-50 focus:border-brand-500"
                        }`}
                      >
                        {specializations.map((spec) => (
                          <option key={spec} value={spec}>
                            {spec}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.specialization && (
                        <p className="mt-1 text-[11px] font-medium text-rose-600">
                          {fieldErrors.specialization}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Form
                  </button>

                  <button
                    type="submit"
                    disabled={predicting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {predicting ? "Predicting..." : "Predict Placement"}
                    </span>
                  </button>
                </div>
              </form>
            </ChartCard>

            {/* Professional Result Card */}
            <div className="lg:col-span-2 bg-navy-900 text-white rounded-2xl p-6 shadow-card flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-600/25 text-brand-200 border border-brand-500/30">
                    Prediction Result
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    {prediction?.model_used || mlStatus.best_model_name}
                  </span>
                </div>

                {!prediction ? (
                  <div className="py-12 text-center space-y-2.5">
                    <Sparkles className="h-9 w-9 text-brand-400 mx-auto" />
                    <p className="text-base font-semibold">
                      Awaiting Student Profile
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
                      Fill out the form and click{" "}
                      <strong className="text-white">Predict Placement</strong>{" "}
                      to generate a live Scikit-learn prediction and inspect key
                      influencing factors.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Outcome Header */}
                    <div
                      className={`p-4 rounded-xl border flex items-center gap-3.5 ${
                        isPlacedPrediction
                          ? "bg-brand-600/20 border-brand-400/40"
                          : "bg-amber-500/15 border-amber-400/40"
                      }`}
                    >
                      {isPlacedPrediction ? (
                        <CheckCircle2 className="h-10 w-10 text-brand-400 shrink-0" />
                      ) : (
                        <XCircle className="h-10 w-10 text-amber-400 shrink-0" />
                      )}
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                          Predicted Placement Status
                        </p>
                        <p className="text-2xl font-bold text-white">
                          {prediction.predicted_status}
                        </p>
                      </div>
                    </div>

                    {/* Probability Estimate */}
                    {prediction.supports_probability ? (
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-300 font-medium">
                            Placement Probability
                          </span>
                          <span className="font-bold text-brand-300 tabular-nums text-sm">
                            {prediction.placement_probability_pct}%
                          </span>
                        </div>
                        <div className="h-3 w-full rounded-full bg-navy-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isPlacedPrediction
                                ? "bg-gradient-to-r from-brand-500 to-brand-400"
                                : "bg-gradient-to-r from-amber-500 to-amber-400"
                            }`}
                            style={{
                              width: `${prediction.placement_probability_pct}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-300">
                        Probability estimates are not supported by{" "}
                        {prediction.model_used}.
                      </p>
                    )}

                    {/* Model Name & Test Accuracy */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-navy-800/80 border border-navy-700/70">
                        <p className="text-slate-400 text-[11px]">Model Used</p>
                        <p className="mt-0.5 font-semibold text-white truncate">
                          {prediction.model_used}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-navy-800/80 border border-navy-700/70">
                        <p className="text-slate-400 text-[11px]">
                          Test Accuracy / F1
                        </p>
                        <p className="mt-0.5 font-semibold tabular-nums text-brand-300">
                          {fmtPct(prediction.model_accuracy)} /{" "}
                          {fmtPct(prediction.model_f1_score)}
                        </p>
                      </div>
                    </div>

                    {/* Important Factors Influencing This Prediction */}
                    <div className="rounded-xl bg-navy-800/80 border border-navy-700/70 p-4 space-y-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-200">
                        Important Factors Influencing Prediction
                      </p>
                      <div className="space-y-2">
                        {(prediction.influencing_factors || []).map((factor) => {
                          const isPositive = factor.direction === "positive";
                          return (
                            <div
                              key={factor.field}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isPositive ? (
                                  <TrendingUp className="h-3.5 w-3.5 text-brand-400 shrink-0" />
                                ) : (
                                  <TrendingDown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                )}
                                <span className="text-slate-200 truncate">
                                  {factor.label}:{" "}
                                  <strong className="text-white">
                                    {factor.value}
                                  </strong>
                                </span>
                              </div>
                              <span
                                className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  isPositive
                                    ? "bg-brand-500/20 text-brand-200"
                                    : "bg-amber-500/20 text-amber-200"
                                }`}
                              >
                                {isPositive ? "Supports Placed" : "Lowers Odds"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Mandatory Estimation Disclaimer */}
              <div className="mt-5 pt-4 border-t border-navy-800 flex items-start gap-2 text-[11px] text-slate-300 leading-relaxed">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Disclaimer:</strong> This result is a statistical
                  estimate based on historical campus placement data and does
                  not guarantee actual placement.
                </span>
              </div>
            </div>
          </div>

          {/* Real Held-Out Test Metrics KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <StatCard
              title="Selected Best Model"
              value={mlStatus.best_model_name}
              subtitle={`5-Fold CV F1: ${fmtPct(bestMetrics?.cv_f1_mean)}`}
              icon={Award}
              variant="navy"
            />
            <StatCard
              title="Test Accuracy"
              value={fmtPct(bestMetrics?.accuracy)}
              subtitle={`Evaluated on ${mlStatus.dataset_summary?.test_records} test records`}
              icon={Target}
              variant="blue"
            />
            <StatCard
              title="Test Precision / Recall"
              value={`${fmtPct(bestMetrics?.precision)} / ${fmtPct(bestMetrics?.recall)}`}
              subtitle="Positive class: Placed"
              icon={Activity}
              variant="navy"
            />
            <StatCard
              title="Test F1-Score"
              value={fmtPct(bestMetrics?.f1_score)}
              subtitle="Primary model selection metric"
              icon={Sparkles}
              variant="blue"
            />
          </div>

          {/* Model Comparison Chart & Evaluation Table + Confusion Matrix */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="Model Performance Comparison"
              subtitle="Test-set Accuracy, Precision, Recall, and F1-Score (%) across all 3 classifiers"
              badge="Stratified Test Split"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonChartData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="model"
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
                    <Bar dataKey="Accuracy" fill="#0b1930" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Precision" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Recall" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="F1-Score" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <div className="space-y-6">
              <ChartCard
                title="Evaluation Metrics Table"
                subtitle={`Selection criterion: ${mlStatus.selection_criterion}`}
                badge="Real Test Metrics"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                        <th className="pb-2.5 pr-3">Model</th>
                        <th className="pb-2.5 pr-3 text-right">Accuracy</th>
                        <th className="pb-2.5 pr-3 text-right">Precision</th>
                        <th className="pb-2.5 pr-3 text-right">Recall</th>
                        <th className="pb-2.5 pr-3 text-right">F1</th>
                        <th className="pb-2.5 text-right">CV F1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(mlStatus.models_comparison || []).map((m) => {
                        const isBest = m.model_name === mlStatus.best_model_name;
                        return (
                          <tr
                            key={m.model_name}
                            className={isBest ? "bg-brand-50/60" : "hover:bg-slate-50"}
                          >
                            <td className="py-2.5 pr-3 font-semibold text-navy-900">
                              <span className="inline-flex items-center gap-2">
                                {m.model_name}
                                {isBest && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-600 text-white font-semibold">
                                    Best
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums font-medium">
                              {fmtPct(m.accuracy)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {fmtPct(m.precision)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">
                              {fmtPct(m.recall)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums font-bold text-brand-700">
                              {fmtPct(m.f1_score)}
                            </td>
                            <td className="py-2.5 text-right tabular-nums text-slate-600">
                              {fmtPct(m.cv_f1_mean)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </ChartCard>

              {cm && (
                <ChartCard
                  title={`Confusion Matrix (${mlStatus.best_model_name})`}
                  subtitle="Held-out test set predictions vs. actual placement outcomes"
                  badge="Test Split"
                >
                  <div className="grid grid-cols-3 gap-2 text-xs text-center items-center">
                    <div />
                    <div className="font-semibold text-slate-500 pb-1">
                      Pred: Not Placed
                    </div>
                    <div className="font-semibold text-slate-500 pb-1">
                      Pred: Placed
                    </div>

                    <div className="font-semibold text-slate-500 text-right pr-2">
                      Actual: Not Placed
                    </div>
                    <div className="p-3 rounded-xl bg-navy-900 text-white font-bold tabular-nums">
                      <span className="block text-lg">{cm.tn}</span>
                      <span className="text-[10px] font-normal text-slate-300">
                        True Negative
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold tabular-nums">
                      <span className="block text-lg">{cm.fp}</span>
                      <span className="text-[10px] font-normal">
                        False Positive
                      </span>
                    </div>

                    <div className="font-semibold text-slate-500 text-right pr-2">
                      Actual: Placed
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 font-bold tabular-nums">
                      <span className="block text-lg">{cm.fn}</span>
                      <span className="text-[10px] font-normal">
                        False Negative
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-brand-600 text-white font-bold tabular-nums">
                      <span className="block text-lg">{cm.tp}</span>
                      <span className="text-[10px] font-normal text-brand-100">
                        True Positive
                      </span>
                    </div>
                  </div>
                </ChartCard>
              )}
            </div>
          </div>

          {/* Global Feature Importances & Recent Predictions */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="Global Model Feature Influence"
              subtitle={`Feature weights from ${mlStatus.best_model_name}`}
              badge={mlStatus.feature_importances?.[0]?.metric_type || "Importance"}
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mlStatus.feature_importances || []}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 40, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: "#64748b", fontSize: 11 }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="feature"
                      width={165}
                      tick={{ fill: "#0b1930", fontSize: 11 }}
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
                    <Bar
                      dataKey="importance"
                      name="Importance"
                      fill="#2563eb"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Recent Predictions (MySQL)"
              subtitle="Logged inference calls stored in prediction_logs"
              badge="History"
            >
              {(mlStatus.recent_predictions || []).length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                  Submit a student profile above to log your first prediction.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                        <th className="pb-2.5 pr-3">Spec.</th>
                        <th className="pb-2.5 pr-3">Degree %</th>
                        <th className="pb-2.5 pr-3">Work Exp</th>
                        <th className="pb-2.5 pr-3">Prediction</th>
                        <th className="pb-2.5 text-right">Prob.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mlStatus.recent_predictions.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-medium text-navy-900">
                            {row.specialization}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums">
                            {row.degree_percentage}%
                          </td>
                          <td className="py-2.5 pr-3">{row.work_experience}</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                row.predicted_status === "Placed"
                                  ? "bg-brand-50 text-brand-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {row.predicted_status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-navy-900">
                            {(Number(row.placement_probability) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
