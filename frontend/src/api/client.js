const API_BASE = "/api";

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `API error (${response.status})`);
    error.status = response.status;
    error.details = data.details || null;
    throw error;
  }
  return data;
}

export const apiClient = {
  getHealth: async () => parseResponse(await fetch(`${API_BASE}/health`)),
  getOverview: async () => parseResponse(await fetch(`${API_BASE}/overview`)),

  getDatasetSchema: async () =>
    parseResponse(await fetch(`${API_BASE}/datasets/schema`)),

  inspectDataset: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${API_BASE}/datasets/inspect`, {
      method: "POST",
      body: formData,
    });
    return parseResponse(response);
  },

  uploadDataset: async ({ file, columnMapping, replace = true }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (columnMapping) {
      formData.append("column_mapping", JSON.stringify(columnMapping));
    }
    formData.append("replace", replace ? "true" : "false");

    const response = await fetch(`${API_BASE}/datasets/upload`, {
      method: "POST",
      body: formData,
    });
    return parseResponse(response);
  },

  loadDefaultDataset: async () => {
    const response = await fetch(`${API_BASE}/datasets/load-default`, {
      method: "POST",
    });
    return parseResponse(response);
  },

  getCurrentDataset: async (limit = 25, offset = 0) =>
    parseResponse(
      await fetch(`${API_BASE}/datasets/current?limit=${limit}&offset=${offset}`)
    ),

  clearCurrentDataset: async () => {
    const response = await fetch(`${API_BASE}/datasets/current`, {
      method: "DELETE",
    });
    return parseResponse(response);
  },

  // SQL-based MySQL Analytics Endpoints
  getOverviewDashboard: async () =>
    parseResponse(await fetch(`${API_BASE}/analytics/overview`)),

  getAnalyticsSummary: async () =>
    parseResponse(await fetch(`${API_BASE}/analytics/summary`)),

  getPlacementAnalytics: async () =>
    parseResponse(await fetch(`${API_BASE}/analytics/placement`)),

  getSalaryAnalytics: async ({
    specialization = "All",
    workExperience = "All",
    academicBand = "All",
    gender = "All",
  } = {}) => {
    const params = new URLSearchParams();
    if (specialization && specialization !== "All")
      params.set("specialization", specialization);
    if (workExperience && workExperience !== "All")
      params.set("work_experience", workExperience);
    if (academicBand && academicBand !== "All")
      params.set("academic_band", academicBand);
    if (gender && gender !== "All") params.set("gender", gender);

    const qs = params.toString();
    return parseResponse(
      await fetch(`${API_BASE}/analytics/salary${qs ? `?${qs}` : ""}`)
    );
  },

  getStudentsAnalytics: async ({
    search = "",
    specialization = "All",
    status = "All",
    workExperience = "All",
    minScore = null,
    maxScore = null,
    limit = 20,
    offset = 0,
  } = {}) => {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    if (search) params.set("search", search);
    if (specialization && specialization !== "All")
      params.set("specialization", specialization);
    if (status && status !== "All") params.set("status", status);
    if (workExperience && workExperience !== "All")
      params.set("work_experience", workExperience);
    if (minScore !== null && minScore !== "")
      params.set("min_score", String(minScore));
    if (maxScore !== null && maxScore !== "")
      params.set("max_score", String(maxScore));

    return parseResponse(
      await fetch(`${API_BASE}/analytics/students?${params.toString()}`)
    );
  },

  // Machine Learning Endpoints
  getMlStatus: async () => parseResponse(await fetch(`${API_BASE}/ml/status`)),

  trainMlModels: async () => {
    const response = await fetch(`${API_BASE}/ml/train`, {
      method: "POST",
    });
    return parseResponse(response);
  },

  predictPlacement: async (payload) => {
    const response = await fetch(`${API_BASE}/ml/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseResponse(response);
  },

  // Reports & Exports
  getReportsSummary: async () =>
    parseResponse(await fetch(`${API_BASE}/reports/summary`)),

  downloadBlob: async (url, fallbackFilename) => {
    const response = await fetch(url);
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Export failed (${response.status})`);
    }
    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || fallbackFilename;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    return filename;
  },

  downloadReportCsv: (reportType) =>
    apiClient.downloadBlob(
      `${API_BASE}/reports/export/csv?type=${encodeURIComponent(reportType)}`,
      `${reportType}_report.csv`
    ),

  downloadReportPdf: (reportType) =>
    apiClient.downloadBlob(
      `${API_BASE}/reports/export/pdf?type=${encodeURIComponent(reportType)}`,
      `${reportType}_report.pdf`
    ),

  downloadFilteredStudentsCsv: ({
    search = "",
    specialization = "All",
    status = "All",
    workExperience = "All",
    minScore = "",
    maxScore = "",
  } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (specialization && specialization !== "All")
      params.set("specialization", specialization);
    if (status && status !== "All") params.set("status", status);
    if (workExperience && workExperience !== "All")
      params.set("work_experience", workExperience);
    if (minScore !== "" && minScore !== null)
      params.set("min_score", String(minScore));
    if (maxScore !== "" && maxScore !== null)
      params.set("max_score", String(maxScore));
    const qs = params.toString();
    return apiClient.downloadBlob(
      `${API_BASE}/reports/export/students${qs ? `?${qs}` : ""}`,
      "filtered_student_records.csv"
    );
  },
};
