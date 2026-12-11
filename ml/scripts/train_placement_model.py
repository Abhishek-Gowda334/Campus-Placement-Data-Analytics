"""
Train and evaluate Scikit-learn placement classification models on MySQL data.
Prevents data leakage by excluding salary and post-placement attributes and fitting
all preprocessing strictly on the stratified training split.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db import get_db_connection  # noqa: E402
from config.settings import Config  # noqa: E402

NUMERIC_FEATURES = [
    "ssc_percentage",
    "hsc_percentage",
    "degree_percentage",
    "mba_percentage",
    "employability_test_percentage",
]
CATEGORICAL_FEATURES = ["work_experience", "specialization"]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES
EXCLUDED_LEAKAGE_FIELDS = [
    "salary",
    "salary_package_lpa",
    "company_tier",
    "placement_year",
    "student_code",
]

BUNDLE_FILENAME = "placement_classifier_bundle.joblib"
EVAL_JSON_FILENAME = "placement_evaluation.json"


def load_training_dataframe_from_mysql() -> pd.DataFrame:
    """Query pre-placement student features and target status from MySQL (no salary join)."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT
                ap.ssc_percentage,
                ap.hsc_percentage,
                ap.degree_percentage,
                sk.work_experience,
                s.specialization,
                ap.mba_percentage,
                sk.employability_test_percentage,
                pd.placement_status
            FROM students s
            INNER JOIN academic_performance ap ON ap.student_id = s.id
            INNER JOIN skills sk ON sk.student_id = s.id
            INNER JOIN placement_details pd ON pd.student_id = s.id
            WHERE pd.placement_status IN ('Placed', 'Not Placed')
            """
        )
        rows = cursor.fetchall()
        if not rows:
            return pd.DataFrame(columns=[*ALL_FEATURES, "placement_status"])

        df = pd.DataFrame(rows)
        for col in NUMERIC_FEATURES:
            df[col] = pd.to_numeric(df[col], errors="coerce")
        for col in CATEGORICAL_FEATURES:
            df[col] = df[col].astype(str).str.strip()
        return df
    finally:
        cursor.close()
        conn.close()


def _build_preprocessor() -> ColumnTransformer:
    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipeline, NUMERIC_FEATURES),
            ("cat", categorical_pipeline, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )


def _extract_feature_importance(pipeline: Pipeline) -> List[Dict[str, Any]]:
    """Extract feature importance / coefficient magnitudes from the fitted pipeline."""
    preprocessor: ColumnTransformer = pipeline.named_steps["preprocessor"]
    clf = pipeline.named_steps["classifier"]

    feature_names: List[str] = []
    for name, trans, cols in preprocessor.transformers_:
        if name == "num":
            feature_names.extend(cols)
        elif name == "cat":
            encoder: OneHotEncoder = trans.named_steps["encoder"]
            feature_names.extend(encoder.get_feature_names_out(cols).tolist())

    if hasattr(clf, "feature_importances_"):
        raw_scores = np.asarray(clf.feature_importances_, dtype=float)
        metric_type = "Gini Importance"
    elif hasattr(clf, "coef_"):
        raw_scores = np.abs(np.asarray(clf.coef_[0], dtype=float))
        total = float(raw_scores.sum()) or 1.0
        raw_scores = raw_scores / total
        metric_type = "Normalized |Coefficient|"
    else:
        return []

    items = [
        {
            "feature": fname,
            "importance": round(float(score), 4),
            "metric_type": metric_type,
        }
        for fname, score in zip(feature_names, raw_scores)
    ]
    return sorted(items, key=lambda item: item["importance"], reverse=True)


def train_and_evaluate_models() -> Dict[str, Any]:
    """Train Logistic Regression, Decision Tree, and Random Forest on MySQL data and save best model."""
    df = load_training_dataframe_from_mysql()
    if len(df) < 20:
        raise ValueError(
            f"At least 20 labeled student records are required in MySQL to train ML models (found {len(df)})."
        )

    X = df[ALL_FEATURES].copy()
    y = (df["placement_status"] == "Placed").astype(int)

    class_counts = y.value_counts().to_dict()
    if len(class_counts) < 2 or min(class_counts.values()) < 4:
        raise ValueError(
            "Both 'Placed' and 'Not Placed' classes require at least 4 samples for stratified train-test splitting."
        )

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=42,
        stratify=y,
    )

    candidate_models = {
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42),
        "Decision Tree": DecisionTreeClassifier(
            max_depth=5, min_samples_leaf=3, random_state=42
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=200, max_depth=8, min_samples_leaf=2, random_state=42
        ),
    }

    trained_pipelines: Dict[str, Pipeline] = {}
    comparison_results: List[Dict[str, Any]] = []

    cv_splits = min(5, int(y_train.value_counts().min()))
    cv = StratifiedKFold(n_splits=cv_splits, shuffle=True, random_state=42) if cv_splits >= 2 else None

    for model_name, estimator in candidate_models.items():
        pipeline = Pipeline(
            steps=[
                ("preprocessor", _build_preprocessor()),
                ("classifier", estimator),
            ]
        )
        pipeline.fit(X_train, y_train)
        y_pred = pipeline.predict(X_test)

        acc = round(float(accuracy_score(y_test, y_pred)), 4)
        prec = round(float(precision_score(y_test, y_pred, zero_division=0)), 4)
        rec = round(float(recall_score(y_test, y_pred, zero_division=0)), 4)
        f1 = round(float(f1_score(y_test, y_pred, zero_division=0)), 4)

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        tn, fp, fn, tp = [int(v) for v in cm.ravel()]

        cv_f1_mean = None
        if cv is not None:
            cv_scores = cross_val_score(pipeline, X_train, y_train, cv=cv, scoring="f1")
            cv_f1_mean = round(float(np.mean(cv_scores)), 4)

        trained_pipelines[model_name] = pipeline
        comparison_results.append(
            {
                "model_name": model_name,
                "accuracy": acc,
                "precision": prec,
                "recall": rec,
                "f1_score": f1,
                "cv_f1_mean": cv_f1_mean,
                "confusion_matrix": {
                    "matrix": [[tn, fp], [fn, tp]],
                    "tn": tn,
                    "fp": fp,
                    "fn": fn,
                    "tp": tp,
                },
            }
        )

    # Select best-performing model primarily by F1-score, then Accuracy, then Recall
    best_result = max(
        comparison_results,
        key=lambda m: (m["f1_score"], m["accuracy"], m["recall"]),
    )
    best_model_name = best_result["model_name"]
    best_pipeline = trained_pipelines[best_model_name]
    feature_importances = _extract_feature_importance(best_pipeline)

    specializations = sorted(
        [s for s in df["specialization"].dropna().unique().tolist() if s]
    )
    work_experiences = sorted(
        [w for w in df["work_experience"].dropna().unique().tolist() if w]
    )

    metadata: Dict[str, Any] = {
        "trained": True,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "best_model_name": best_model_name,
        "selection_criterion": "F1-Score (tie-breakers: Accuracy, Recall)",
        "dataset_summary": {
            "total_records": int(len(df)),
            "train_records": int(len(X_train)),
            "test_records": int(len(X_test)),
            "placed_total": int(y.sum()),
            "not_placed_total": int((1 - y).sum()),
            "stratified_split": "80% Train / 20% Test",
        },
        "features_used": ALL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "excluded_leakage_fields": EXCLUDED_LEAKAGE_FIELDS,
        "categorical_options": {
            "specializations": specializations,
            "work_experience": work_experiences,
        },
        "models_comparison": comparison_results,
        "best_model_metrics": best_result,
        "feature_importances": feature_importances,
    }

    Config.ML_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    bundle_path = Config.ML_MODELS_DIR / BUNDLE_FILENAME
    eval_path = Config.ML_MODELS_DIR / EVAL_JSON_FILENAME

    joblib.dump(
        {
            "pipeline": best_pipeline,
            "metadata": metadata,
        },
        bundle_path,
    )
    eval_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    return metadata


if __name__ == "__main__":
    result = train_and_evaluate_models()
    print(f"Best model: {result['best_model_name']}")
    for m in result["models_comparison"]:
        print(
            f" - {m['model_name']}: Acc={m['accuracy']:.4f}, Prec={m['precision']:.4f}, "
            f"Rec={m['recall']:.4f}, F1={m['f1_score']:.4f}"
        )
