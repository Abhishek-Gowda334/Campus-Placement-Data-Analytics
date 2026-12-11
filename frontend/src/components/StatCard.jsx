import { ArrowUpRight } from "lucide-react";

export default function StatCard({
  title,
  value,
  change,
  subtitle,
  icon: Icon,
  variant = "blue",
}) {
  const iconColors = {
    blue: "bg-brand-50 text-brand-600 border-brand-100",
    navy: "bg-navy-50 text-navy-800 border-navy-100",
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-navy-900 tabular-nums tracking-tight">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`p-2.5 rounded-xl border shrink-0 ${
              iconColors[variant] || iconColors.blue
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        {subtitle && <span className="text-slate-500 truncate">{subtitle}</span>}
        {change && (
          <span className="inline-flex items-center gap-0.5 font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 shrink-0">
            <ArrowUpRight className="h-3 w-3" />
            {change}
          </span>
        )}
      </div>
    </div>
  );
}
