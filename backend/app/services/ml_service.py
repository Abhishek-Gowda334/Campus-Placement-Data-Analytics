"""Service layer bridging Flask endpoints with the Scikit-learn Joblib model bundle."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, List

import joblib
import pandas as pd

from app.db import get_db_connection
from config.settings import Config

ML_SCRIPTS_DIR = Path(__file__).resolve().parent.parent.parent.parent / "ml" / "scripts"
if str(ML_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(ML_SCRIPTS_DIR))

from train_placement_model import (  # noqa: E402
    ALL_FEATURES,
    BUNDLE_FILENAME,
    NUMERIC_FEATURES,
    train_and_evaluate_models,
)


def _bundle_path() -> Path:
    return Config.ML_MODELS_DIR / BUNDLE_FILENAME


def get_model_status() -> Dict[str, Any]:
    """Return saved model evaluation metadata if trained, or {trained: False}."""
    path = _bundle_path()
    if not path.exists():
        # Fetch specialization options from MySQL if available so UI remains helpful
        specializations: List[str] = []
        has_mysql_data = False
        try:
            conn = get_db_connection(use_database=True)
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM students")
            has_mysql_data = int(cursor.fetchone()[0]) > 0
            cursor.execute("SELECT DISTINCT specialization FROM students ORDER BY specialization ASC")
            specializations = [r[0] for r in cursor.fetchall()]
            cursor.close()
            conn.close()
        except Exception:
            pass

        return {
            "trained": False,
            "has_mysql_data": has_mysql_data,
            "specializations": specializations,
        }

    bundle = joblib.load(path)
    metadata = dict(bundle.get("metadata", {}))
    metadata["trained"] = True
    return metadata


def train_models() -> Dict[str, Any]:
    """Train candidate models on current MySQL dataset and persist best pipeline."""
    return train_and_evaluate_models()


def predict_placement(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate student input features, run Joblib pipeline inference, and log to MySQL."""
    path = _bundle_path()
    if not path.exists():
        raise FileNotFoundError(
            "No trained placement model found. Train the ML models first."
        )

    bundle = joblib.load(path)
    pipeline = bundle["pipeline"]
    metadata = bundle["metadata"]

    cleaned: Dict[str, Any] = {}
    for field in NUMERIC_FEATURES:
        if field not in payload or payload[field] in ("", None):
            raise ValueError(f"Missing required numeric field: '{field}'.")
        try:
            val = float(payload[field])
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Field '{field}' must be numeric.") from exc
        if val < 0.0 or val > 100.0:
            raise ValueError(f"Field '{field}' must be between 0 and 100.")
        cleaned[field] = round(val, 2)

    for field in ("work_experience", "specialization"):
        val = str(payload.get(field, "")).strip()
        if not val:
            raise ValueError(f"Missing required categorical field: '{field}'.")
        cleaned[field] = val

    input_df = pd.DataFrame([{col: cleaned[col] for col in ALL_FEATURES}])

    pred_class = int(pipeline.predict(input_df)[0])
    supports_probability = hasattr(pipeline, "predict_proba")
    if supports_probability:
        probs = pipeline.predict_proba(input_df)[0]
        placed_prob = float(probs[1])
    else:
        placed_prob = 1.0 if pred_class == 1 else 0.0

    predicted_status = "Placed" if pred_class == 1 else "Not Placed"
    model_name = metadata.get("best_model_name", "Unknown")
    influencing_factors = _compute_prediction_factors(pipeline, input_df, cleaned)

    # Persist prediction to MySQL prediction_logs
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO prediction_logs (
                ssc_percentage,
                hsc_percentage,
                degree_percentage,
                work_experience,
                specialization,
                mba_percentage,
                employability_test_percentage,
                predicted_status,
                placement_probability,
                model_name
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                cleaned["ssc_percentage"],
                cleaned["hsc_percentage"],
                cleaned["degree_percentage"],
                cleaned["work_experience"],
                cleaned["specialization"],
                cleaned["mba_percentage"],
                cleaned["employability_test_percentage"],
                predicted_status,
                round(placed_prob, 4),
                model_name,
            ),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()

    return {
        "predicted_status": predicted_status,
        "supports_probability": supports_probability,
        "placement_probability": round(placed_prob, 4) if supports_probability else None,
        "placement_probability_pct": round(placed_prob * 100, 2) if supports_probability else None,
        "not_placed_probability_pct": round((1.0 - placed_prob) * 100, 2) if supports_probability else None,
        "model_used": model_name,
        "model_accuracy": metadata.get("best_model_metrics", {}).get("accuracy"),
        "model_f1_score": metadata.get("best_model_metrics", {}).get("f1_score"),
        "influencing_factors": influencing_factors,
        "input_features": cleaned,
    }


def _compute_prediction_factors(
    pipeline: Any,
    input_df: pd.DataFrame,
    cleaned: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Compute per-student feature contributions directly from the fitted Scikit-learn pipeline."""
    FEATURE_LABELS = {
        "ssc_percentage": ("Secondary Education %", lambda v: f"{v}%"),
        "hsc_percentage": ("Higher Secondary %", lambda v: f"{v}%"),
        "degree_percentage": ("Degree %", lambda v: f"{v}%"),
        "mba_percentage": ("MBA %", lambda v: f"{v}%"),
        "employability_test_percentage": ("Employability Test", lambda v: f"{v}%"),
        "work_experience": ("Work Experience", lambda v: str(v)),
        "specialization": ("Specialization", lambda v: str(v)),
    }

    preprocessor = pipeline.named_steps.get("preprocessor")
    clf = pipeline.named_steps.get("classifier")
    if preprocessor is None or clf is None:
        return []

    x_transformed = preprocessor.transform(input_df)[0]

    # Map each transformed column back to its canonical parent feature
    transformed_parents: List[str] = []
    for name, trans, cols in preprocessor.transformers_:
        if name == "num":
            transformed_parents.extend(cols)
        elif name == "cat":
            encoder = trans.named_steps["encoder"]
            for parent_col, cats in zip(cols, encoder.categories_):
                transformed_parents.extend([parent_col] * len(cats))

    parent_scores: Dict[str, float] = {f: 0.0 for f in ALL_FEATURES}

    if hasattr(clf, "coef_"):
        coefs = clf.coef_[0]
        for parent, coef_val, x_val in zip(transformed_parents, coefs, x_transformed):
            parent_scores[parent] = parent_scores.get(parent, 0.0) + float(coef_val * x_val)
        mode = "log_odds"
    elif hasattr(clf, "feature_importances_"):
        importances = clf.feature_importances_
        for idx, (parent, imp, x_val) in enumerate(
            zip(transformed_parents, importances, x_transformed)
        ):
            if parent in NUMERIC_FEATURES:
                # Positive when student's standardized value is above training mean
                parent_scores[parent] += float(imp) * (1.0 if x_val >= 0 else -1.0)
            else:
                if float(x_val) > 0:
                    parent_scores[parent] += float(imp)
        mode = "importance"
    else:
        return []

    factors: List[Dict[str, Any]] = []
    for field, score in parent_scores.items():
        label, fmt = FEATURE_LABELS.get(field, (field, str))
        val_display = fmt(cleaned.get(field))
        if mode == "log_odds":
            direction = "positive" if score >= 0 else "negative"
        else:
            direction = "positive" if score >= 0 else "negative"
        factors.append(
            {
                "field": field,
                "label": label,
                "value": val_display,
                "impact_score": round(float(score), 4),
                "abs_impact": round(abs(float(score)), 4),
                "direction": direction,
            }
        )

    factors.sort(key=lambda item: item["abs_impact"], reverse=True)
    return factors[:5]


def get_recent_predictions(limit: int = 10) -> List[Dict[str, Any]]:
    """Fetch recent logged predictions from MySQL."""
    conn = get_db_connection(use_database=True)
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT
                id,
                ssc_percentage,
                hsc_percentage,
                degree_percentage,
                work_experience,
                specialization,
                mba_percentage,
                employability_test_percentage,
                predicted_status,
                placement_probability,
                model_name,
                created_at
            FROM prediction_logs
            ORDER BY id DESC
            LIMIT %s
            """,
            (limit,),
        )
        rows = cursor.fetchall()
        formatted: List[Dict[str, Any]] = []
        for r in rows:
            item: Dict[str, Any] = {}
            for k, v in r.items():
                if hasattr(v, "__float__") and not isinstance(v, (int, float, bool)):
                    item[k] = float(v)
                elif k == "created_at" and v is not None:
                    item[k] = v.isoformat()
                else:
                    item[k] = v
            formatted.append(item)
        return formatted
    finally:
        cursor.close()
        conn.close()
