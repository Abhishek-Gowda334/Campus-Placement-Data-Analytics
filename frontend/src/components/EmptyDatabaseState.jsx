import { Database, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function EmptyDatabaseState({
  title = "No Student Records in MySQL",
  description = "Upload a Campus Recruitment CSV dataset or load the Kaggle sample dataset in Data Management to populate SQL-backed analytics.",
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-card">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4 border border-brand-100">
        <Database className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-navy-900">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
        {description}
      </p>
      <Link
        to="/data-management"
        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
      >
        <span>Go to Data Management</span>
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

