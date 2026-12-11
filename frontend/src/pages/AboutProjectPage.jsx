import {
  GraduationCap,
  Cpu,
  Database,
  BarChart3,
  Layers,
  CheckCircle2,
} from "lucide-react";
import ChartCard from "../components/ChartCard";

const TECH_STACK = [
  {
    layer: "Frontend UI",
    tech: "React + Vite",
    detail: "Component-driven SPA with React Router navigation",
  },
  {
    layer: "Styling",
    tech: "Tailwind CSS",
    detail: "Responsive dark navy & white theme with blue accents",
  },
  {
    layer: "Visualizations",
    tech: "Recharts",
    detail: "Interactive bar, line, and area charts for analytics",
  },
  {
    layer: "Backend API",
    tech: "Python Flask",
    detail: "RESTful services connecting UI, database, and ML models",
  },
  {
    layer: "Database",
    tech: "MySQL",
    detail: "Relational storage for student records and prediction logs",
  },
  {
    layer: "Data & ML",
    tech: "Pandas, NumPy & Scikit-learn",
    detail: "Feature engineering, placement classification & salary regression",
  },
];

const CORE_FACTORS = [
  "Secondary & Higher Secondary Percentages (SSC & HSC)",
  "Degree Percentage & Derived CGPA",
  "Prior Work Experience",
  "Academic Specialization",
  "MBA Percentage",
  "Employability Test Score",
];

export default function AboutProjectPage() {
  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-2xl bg-navy-900 text-white p-6 sm:p-8 shadow-card">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-2xl bg-brand-600 flex items-center justify-center shrink-0">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              About Campus Placement Analytics &amp; Prediction System
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-3xl leading-relaxed">
              A full-stack academic analytics and machine learning platform
              designed to uncover how student attributes influence campus
              placement outcomes and salary packages, enabling data-driven
              student preparation and placement cell planning.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Analyzed Placement & Salary Drivers"
          subtitle="Core student attributes evaluated across analytics and ML modules"
          badge="6 Key Predictors"
        >
          <ul className="space-y-3">
            {CORE_FACTORS.map((factor) => (
              <li
                key={factor}
                className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm font-medium text-navy-900"
              >
                <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0" />
                <span>{factor}</span>
              </li>
            ))}
          </ul>
        </ChartCard>

        <ChartCard
          title="System Architecture & Technology Stack"
          subtitle="End-to-end engineering stack powering the application"
          badge="Full-Stack"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {TECH_STACK.map((item) => (
              <div
                key={item.layer}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-brand-300 transition-colors"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                  {item.layer}
                </p>
                <p className="mt-1 text-sm font-bold text-navy-900">
                  {item.tech}
                </p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Pipeline Summary */}
      <ChartCard
        title="End-to-End Architecture Workflow"
        subtitle="How data flows from CSV upload to MySQL SQL analytics, ML inference, and PDF/CSV reports"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: "01. Ingestion",
              title: "MySQL Storage",
              desc: "Store student placement records in structured MySQL tables.",
              icon: Database,
            },
            {
              step: "02. Processing",
              title: "Pandas & NumPy",
              desc: "Clean missing values, encode specializations, and scale features.",
              icon: Layers,
            },
            {
              step: "03. Modeling",
              title: "Scikit-learn",
              desc: "Train classification & regression models for status and CTC.",
              icon: Cpu,
            },
            {
              step: "04. Insights",
              title: "React + Recharts",
              desc: "Deliver interactive visual dashboards and real-time predictions.",
              icon: BarChart3,
            },
          ].map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:shadow-card transition-shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-brand-600">
                    {stage.step}
                  </span>
                  <Icon className="h-4 w-4 text-navy-800" />
                </div>
                <p className="text-sm font-semibold text-navy-900">
                  {stage.title}
                </p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {stage.desc}
                </p>
              </div>
            );
          })}
        </div>
      </ChartCard>
    </div>
  );
}

