import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  User,
  Database,
  FileText,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS } from "./Sidebar";
import { apiClient } from "../api/client";

export default function TopNavbar({ onOpenSidebar, searchQuery, onSearchChange }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [systemEvents, setSystemEvents] = useState([]);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const currentItem =
    SIDEBAR_NAV_ITEMS.find((item) => item.path === location.pathname) ||
    SIDEBAR_NAV_ITEMS[0];

  const loadSystemEvents = useCallback(async () => {
    const items = [];
    try {
      const [health, ds, ml] = await Promise.all([
        apiClient.getHealth().catch(() => null),
        apiClient.getCurrentDataset(1, 0).catch(() => null),
        apiClient.getMlStatus().catch(() => null),
      ]);

      if (health?.database) {
        items.push({
          id: "db",
          ok: Boolean(health.database.connected),
          title: health.database.connected
            ? "MySQL Connected"
            : "MySQL Disconnected",
          detail: health.database.message,
        });
      }

      if (ds) {
        items.push({
          id: "ds",
          ok: Boolean(ds.has_dataset),
          title: ds.has_dataset
            ? `Active Dataset: ${ds.dataset.filename}`
            : "No Active Dataset",
          detail: ds.has_dataset
            ? `${ds.total_stored_records} processed student records in MySQL.`
            : "Upload a CSV file in Data Management to begin analysis.",
        });
      }

      if (ml) {
        items.push({
          id: "ml",
          ok: Boolean(ml.trained),
          title: ml.trained
            ? `Trained Model: ${ml.best_model_name}`
            : "ML Model Not Trained",
          detail: ml.trained
            ? `Held-out test accuracy: ${(ml.best_model_metrics.accuracy * 100).toFixed(2)}% (F1: ${(ml.best_model_metrics.f1_score * 100).toFixed(2)}%).`
            : "Train Scikit-learn models on the Placement Prediction page.",
        });
      }
    } catch {
      items.push({
        id: "err",
        ok: false,
        title: "Backend Unreachable",
        detail: "Unable to connect to the Flask API.",
      });
    }
    setSystemEvents(items);
  }, []);

  useEffect(() => {
    loadSystemEvents();
  }, [loadSystemEvents, location.pathname]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter" && location.pathname !== "/student-analytics") {
      navigate("/student-analytics");
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu + Project Name & Current Section */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 rounded-lg text-navy-900 hover:bg-slate-100 lg:hidden transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-navy-900 truncate">
              Campus Placement Analytics &amp; Prediction System
            </h1>
          </div>
          <p className="text-xs text-slate-500 hidden sm:block truncate">
            Dashboard /{" "}
            <span className="font-medium text-brand-600">
              {currentItem.label}
            </span>
          </p>
        </div>
      </div>

      {/* Right: Search + System Status Notifications + Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Search Input */}
        <div className="relative hidden md:block w-56 lg:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search student code, branch..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-navy-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 transition-all"
          />
        </div>

        {/* Mobile Search Quick Button */}
        <button
          type="button"
          onClick={() => navigate("/student-analytics")}
          className="p-2 rounded-xl text-slate-600 hover:text-navy-900 hover:bg-slate-100 md:hidden transition-colors"
          aria-label="Go to student search"
        >
          <Search className="h-5 w-5" />
        </button>

        {/* Notifications (Live System Status) */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setProfileOpen(false);
              if (next) loadSystemEvents();
            }}
            className="relative p-2 rounded-xl text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition-colors"
            aria-label="System notifications"
          >
            <Bell className="h-5 w-5" />
            {systemEvents.some((e) => !e.ok) && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
            )}
            {systemEvents.length > 0 && systemEvents.every((e) => e.ok) && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-600 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                  System Status
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">
                  Live
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {systemEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5"
                  >
                    {ev.ok ? (
                      <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-brand-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-500" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy-900">
                        {ev.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed break-words">
                        {ev.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile Section */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all"
          >
            <div className="h-7 w-7 rounded-lg bg-navy-900 text-white flex items-center justify-center text-xs font-semibold">
              PA
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-navy-900">
                Placement Admin
              </p>
              <p className="text-[10px] text-slate-500">Career Cell</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-50">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-xs font-semibold text-navy-900">
                  Placement Officer
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  Career &amp; Placement Cell
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate("/data-management");
                }}
                className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Database className="h-3.5 w-3.5 text-slate-400" />
                Data Management
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate("/reports");
                }}
                className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                Reports &amp; Exports
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate("/about");
                }}
                className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <User className="h-3.5 w-3.5 text-slate-400" />
                About Project
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
