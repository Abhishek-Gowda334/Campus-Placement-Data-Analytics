export default function ChartCard({ title, subtitle, badge, children, className = "" }) {
  return (
    <section
      className={`bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card hover:shadow-card-hover transition-shadow duration-200 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        {badge && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-100">
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

