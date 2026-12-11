import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  BarChart3,
  IndianRupee,
  Sparkles,
  Database,
  FileText,
  Info,
  GraduationCap,
  X,
} from "lucide-react";

export const SIDEBAR_NAV_ITEMS = [
  { label: "Overview", path: "/", icon: LayoutDashboard },
  { label: "Student Analytics", path: "/student-analytics", icon: Users },
  { label: "Placement Analysis", path: "/placement-analysis", icon: BarChart3 },
  { label: "Salary Analysis", path: "/salary-analysis", icon: IndianRupee },
  { label: "Placement Prediction", path: "/placement-prediction", icon: Sparkles },
  { label: "Data Management", path: "/data-management", icon: Database },
  { label: "Reports", path: "/reports", icon: FileText },
  { label: "About Project", path: "/about", icon: Info },
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 lg:w-64 bg-navy-900 text-white flex flex-col border-r border-navy-800 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-navy-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-brand-600 flex items-center justify-center shadow-md shadow-brand-600/30">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-white">
                PlaceMetrics
              </p>
              <p className="text-[11px] text-slate-400">
                Analytics & Prediction
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <p className="px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Navigation
          </p>

          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                      : "text-slate-300 hover:bg-navy-800 hover:text-white"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                        isActive ? "text-white" : "text-brand-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Platform Card */}
        <div className="p-4 m-3 rounded-xl bg-navy-800/80 border border-navy-700/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              PlaceMetrics v1.0
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-600/25 text-brand-200 border border-brand-500/30">
              MySQL + ML
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
            Analyzing academic scores, work experience, specialization &amp;
            employability.
          </p>
        </div>
      </aside>
    </>
  );
}
