"""Flask API routes for ML model training, evaluation metrics, and placement prediction."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError

from app.services.ml_service import (
    get_model_status,
    get_recent_predictions,
    predict_placement,
    train_models,
)

ml_bp = Blueprint("ml", __name__)


@ml_bp.route("/ml/status", methods=["GET"])
def ml_status():
    """Return saved Scikit-learn model evaluation metrics and training status."""
    try:
        status = get_model_status()
        status["recent_predictions"] = get_recent_predictions(limit=8)
        return jsonify(status), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to read ML model status: {str(exc)}"}), 500


@ml_bp.route("/ml/train", methods=["POST"])
def ml_train():
    """Train Logistic Regression, Decision Tree, and Random Forest on MySQL records."""
    try:
        metadata = train_models()
        metadata["recent_predictions"] = get_recent_predictions(limit=8)
        return jsonify(metadata), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Model training failed: {str(exc)}"}), 500


@ml_bp.route("/ml/predict", methods=["POST"])
def ml_predict():
    """Run placement classification using the saved Joblib Scikit-learn pipeline."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    try:
        result = predict_placement(payload)
        result["recent_predictions"] = get_recent_predictions(limit=8)
        return jsonify(result), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 400
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except MySQLError as exc:
        return jsonify({"error": f"MySQL insert error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {str(exc)}"}), 500
