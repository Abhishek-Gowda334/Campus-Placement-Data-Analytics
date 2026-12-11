# Campus Placement Analytics & Prediction System

A full-stack web application for analyzing campus placement data, uncovering academic and professional drivers of placement outcomes and salary packages, predicting placement probability using Scikit-learn, and exporting formatted CSV and PDF reports.

---

## Project Overview

The system enables placement cells, faculty, and analysts to:
- **Ingest & Validate Datasets**: Upload Kaggle Campus Recruitment CSV files (or variant CSVs using automatic/interactive column mapping), validate data types, inspect missing values and duplicates, preprocess with Pandas, and store or replace records in MySQL.
- **Analyze Student & Placement Drivers**: Explore dynamic dashboards powered by SQL `JOIN` and aggregation queries across normalized MySQL tables (`students`, `academic_performance`, `skills`, `placement_details`, `salary_details`).
- **Compare Salaries**: Evaluate average, median, highest, and lowest CTC (LPA & INR) exclusively for placed students, analyze specialization and work experience differences, and inspect academic-score vs. salary scatter plots.
- **Predict Placement Outcomes**: Train and compare **Logistic Regression**, **Decision Tree**, and **Random Forest** classifiers using a leakage-free Scikit-learn pipeline, view real held-out test metrics and confusion matrices, and run live predictions with per-student factor attribution.
- **Generate & Export Reports**: View 5 structured reports and export formatted CSVs, chart-embedded PDFs, and filtered student records.

---

## Technologies Used

- **Frontend**: React 18, Vite, React Router DOM, Tailwind CSS, Recharts, Lucide Icons
- **Backend**: Python 3.12, Flask, Flask-CORS, Python-dotenv
- **Database**: MySQL (`mysql-connector-python`, `PyMySQL`, `SQLAlchemy`)
- **Data Processing**: Pandas, NumPy
- **Machine Learning**: Scikit-learn, Joblib
- **Report Generation**: ReportLab (PDF), Matplotlib (embedded high-DPI charts)

---

## Folder Structure

```text
campus-placement-analytics/
├── README.md
├── .gitignore
├── dataset/
│   └── Placement_Data_Full_Class.csv       # Primary Kaggle-schema sample dataset (215 rows)
├── database/
│   ├── schema.sql                          # Normalized 5-table MySQL schema + uploads & prediction logs
│   ├── init_db.py                          # Python script to initialize MySQL tables
│   └── analytics_queries.sql               # Reference SQL analytics queries
├── ml/
│   ├── scripts/
│   │   └── train_placement_model.py        # Stratified Scikit-learn training & evaluation script
│   ├── models/                             # Saved Joblib model bundle & JSON evaluation summary
│   └── notebooks/
├── backend/
│   ├── .env                                # Local environment configuration (MySQL & Flask ports)
│   ├── .env.example                        # Environment template
│   ├── requirements.txt                    # Python dependencies
│   ├── run.py                              # Flask application entrypoint
│   ├── config/
│   │   └── settings.py                     # Configuration loader
│   └── app/
│       ├── __init__.py                     # Flask app factory, CORS, and JSON error handlers
│       ├── db.py                           # MySQL connection utilities & health check
│       ├── routes/
│       │   ├── health.py                   # /api/health, /api/overview
│       │   ├── datasets.py                 # /api/datasets/* (inspect, upload, load-default, current)
│       │   ├── analytics.py                # /api/analytics/* (overview, placement, salary, students)
│       │   ├── ml.py                       # /api/ml/* (status, train, predict)
│       │   └── reports.py                  # /api/reports/* (summary, export csv/pdf/students)
│       └── services/
│           ├── dataset_pipeline.py         # Pandas column mapping, validation, cleaning & stats
│           ├── dataset_service.py          # MySQL transactional persistence across 5 tables
│           ├── analytics_service.py        # SQL analytics queries & Pandas correlation matrix
│           ├── ml_service.py               # Joblib model inference, factor attribution & logging
│           └── reports_service.py          # CSV, filtered records CSV, and ReportLab PDF generation
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js                      # Proxies /api/* to Flask (127.0.0.1:5001)
    ├── tailwind.config.js
    └── src/
        ├── App.jsx                         # React Router routes for all 8 sections
        ├── api/client.js                   # Centralized API & file download client
        ├── components/
        │   ├── Layout.jsx
        │   ├── Sidebar.jsx
        │   ├── TopNavbar.jsx
        │   ├── StatCard.jsx
        │   ├── ChartCard.jsx
        │   └── EmptyDatabaseState.jsx
        └── pages/
            ├── OverviewPage.jsx
            ├── StudentAnalyticsPage.jsx
            ├── PlacementAnalysisPage.jsx
            ├── SalaryAnalysisPage.jsx
            ├── PlacementPredictionPage.jsx
            ├── DataManagementPage.jsx
            ├── ReportsPage.jsx
            └── AboutProjectPage.jsx
```

---

## Installation Steps

### Prerequisites
- Python 3.10+ (tested with Python 3.12)
- Node.js 18+ and npm
- MySQL Server (5.7+ or 8.0+)

### 1. Backend Setup
```bash
cd backend
python3 -m venv venv
./venv/bin/pip install --upgrade pip
./venv/bin/pip install -r requirements.txt
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

---

## MySQL Database Setup

1. Ensure your local MySQL server is running (for example on `127.0.0.1:3306`).
2. Review or update database credentials in `backend/.env` (copy from `backend/.env.example` if needed):
   ```env
   FLASK_HOST=127.0.0.1
   FLASK_PORT=5001
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=
   MYSQL_DATABASE=campus_placement_db
   ```
3. Initialize the normalized MySQL schema (`students`, `academic_performance`, `skills`, `placement_details`, `salary_details`, `dataset_uploads`, `prediction_logs`):
   ```bash
   ./backend/venv/bin/python database/init_db.py
   ```

---

## How to Run Frontend and Backend

Start both servers in separate terminals:

**Terminal 1 — Flask Backend (`http://127.0.0.1:5001`):**
```bash
cd backend
./venv/bin/python run.py
```

**Terminal 2 — React Vite Frontend (`http://127.0.0.1:5173`):**
```bash
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. All `/api/*` requests from Vite are proxied to Flask at `http://127.0.0.1:5001`.

---

## Dataset Requirements

The application is designed around the **Kaggle Campus Recruitment dataset** (`dataset/Placement_Data_Full_Class.csv`).

### Required Fields (Auto-Mapped or Manually Mapped via UI)
| Canonical Field | Common Kaggle Header | Description |
| :--- | :--- | :--- |
| `gender` | `gender` | Student gender (`M`/`F` or `Male`/`Female`) |
| `ssc_percentage` | `ssc_p` | Secondary education percentage (0–100) |
| `hsc_percentage` | `hsc_p` | Higher secondary percentage (0–100) |
| `degree_percentage` | `degree_p` | Undergraduate degree percentage (0–100) |
| `work_experience` | `workex` | Prior work experience (`Yes`/`No` or months) |
| `specialization` | `specialisation` | Academic specialization (e.g., `Mkt&Fin`, `Mkt&HR`) |
| `mba_percentage` | `mba_p` | MBA / postgraduate percentage (0–100) |
| `employability_test_percentage` | `etest_p` | Employability / aptitude test percentage (0–100) |
| `placement_status` | `status` | Placement outcome (`Placed` / `Not Placed`) |
| `salary` | `salary` | Salary package (INR or LPA; `NULL` when `Not Placed`) |

Optional columns such as `sl_no`, `ssc_b`, `hsc_b`, `hsc_s`, `degree_t`, `cgpa`, `internships_count`, `technical_skills_score`, and `communication_skills_score` are automatically preserved if present and reported as unavailable in analysis views when absent.

---

## Machine Learning Workflow

1. **Leakage Prevention**: Training queries MySQL excluding `salary`, `salary_package_lpa`, `company_tier`, `placement_year`, and `student_code`.
2. **Stratified Split**: Splits records into **80% training** and **20% held-out test** sets stratified on `placement_status`.
3. **Preprocessing Pipeline**: Fits `SimpleImputer` (median/mode), `StandardScaler` (numeric features), and `OneHotEncoder` (categorical features) inside a Scikit-learn `ColumnTransformer` strictly on the training fold.
4. **Model Training & Comparison**: Trains and evaluates **Logistic Regression**, **Decision Tree**, and **Random Forest** on the held-out test set using Accuracy, Precision, Recall, F1-score, Confusion Matrix, and 5-fold Stratified Cross-Validation.
5. **Best Model Selection & Persistence**: Selects the highest-performing model (primary criterion: F1-score; tie-breakers: Accuracy and Recall) and persists the complete preprocessing + classifier pipeline with `joblib` under `ml/models/placement_classifier_bundle.joblib`.
6. **Live Inference & Attribution**: Accepts student profile inputs via `/api/ml/predict`, computes placement prediction, probability (`predict_proba`), and per-student influencing factors, and logs results to MySQL `prediction_logs`.

You can also train directly from the CLI:
```bash
./backend/venv/bin/python ml/scripts/train_placement_model.py
```
