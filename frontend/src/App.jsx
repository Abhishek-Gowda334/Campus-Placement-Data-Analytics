import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import OverviewPage from "./pages/OverviewPage";
import StudentAnalyticsPage from "./pages/StudentAnalyticsPage";
import PlacementAnalysisPage from "./pages/PlacementAnalysisPage";
import SalaryAnalysisPage from "./pages/SalaryAnalysisPage";
import PlacementPredictionPage from "./pages/PlacementPredictionPage";
import DataManagementPage from "./pages/DataManagementPage";
import ReportsPage from "./pages/ReportsPage";
import AboutProjectPage from "./pages/AboutProjectPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<OverviewPage />} />
          <Route path="student-analytics" element={<StudentAnalyticsPage />} />
          <Route path="placement-analysis" element={<PlacementAnalysisPage />} />
          <Route path="salary-analysis" element={<SalaryAnalysisPage />} />
          <Route
            path="placement-prediction"
            element={<PlacementPredictionPage />}
          />
          <Route path="data-management" element={<DataManagementPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="about" element={<AboutProjectPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
