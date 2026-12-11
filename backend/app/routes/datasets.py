"""Flask routes for CSV dataset inspection, validation, preprocessing, and MySQL storage."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError

from app.services.dataset_pipeline import (
    CANONICAL_SCHEMA,
    inspect_csv,
    preprocess_dataset,
)
from app.services.dataset_service import (
    clear_active_dataset,
    get_active_dataset_summary,
    save_processed_dataset,
)
from config.settings import Config

datasets_bp = Blueprint("datasets", __name__)


@datasets_bp.route("/datasets/schema", methods=["GET"])
def get_canonical_schema():
    """Return canonical Kaggle Campus Recruitment schema fields and aliases."""
    fields = [
        {
            "field": field,
            "label": spec["label"],
            "required": spec["required"],
            "dtype": spec["dtype"],
            "aliases": spec["aliases"],
        }
        for field, spec in CANONICAL_SCHEMA.items()
    ]
    return jsonify({"fields": fields}), 200


@datasets_bp.route("/datasets/inspect", methods=["POST"])
def inspect_uploaded_csv():
    """Inspect CSV headers and propose automatic column mappings before ingestion."""
    if "file" not in request.files:
        return jsonify({"error": "No CSV file provided under form field 'file'."}), 400

    uploaded = request.files["file"]
    filename = (uploaded.filename or "").strip()
    if not filename:
        return jsonify({"error": "Uploaded file has an empty filename."}), 400
    if not filename.lower().endswith(".csv"):
        return jsonify({"error": "Only .csv files are supported."}), 400

    try:
        file_bytes = uploaded.read()
        inspection = inspect_csv(file_bytes)
        inspection["filename"] = filename
        return jsonify(inspection), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to inspect CSV: {str(exc)}"}), 500


@datasets_bp.route("/datasets/upload", methods=["POST"])
def upload_and_process_dataset():
    """Validate, preprocess with Pandas, and store uploaded CSV dataset in MySQL."""
    if "file" not in request.files:
        return jsonify({"error": "No CSV file provided under form field 'file'."}), 400

    uploaded = request.files["file"]
    filename = (uploaded.filename or "").strip()
    if not filename:
        return jsonify({"error": "Uploaded file has an empty filename."}), 400
    if not filename.lower().endswith(".csv"):
        return jsonify({"error": "Only .csv files are supported."}), 400

    user_mapping: Optional[Dict[str, Optional[str]]] = None
    raw_mapping = request.form.get("column_mapping")
    if raw_mapping:
        try:
            parsed_mapping = json.loads(raw_mapping)
            if not isinstance(parsed_mapping, dict):
                return jsonify({"error": "column_mapping must be a JSON object."}), 400
            user_mapping = parsed_mapping
        except json.JSONDecodeError:
            return jsonify({"error": "Invalid JSON in column_mapping."}), 400

    replace_flag = request.form.get("replace", "true").lower() in ("true", "1", "yes")

    try:
        file_bytes = uploaded.read()
        processed = preprocess_dataset(file_bytes, user_mapping=user_mapping)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Preprocessing failed: {str(exc)}"}), 500

    if not processed.get("valid"):
        return jsonify(
            {
                "error": "Dataset validation failed.",
                "details": processed,
            }
        ), 400

    try:
        stored_summary = save_processed_dataset(
            filename=Path(filename).name,
            processed=processed,
            replace_existing=replace_flag,
        )
        return jsonify(stored_summary), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL storage error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to store dataset: {str(exc)}"}), 500


@datasets_bp.route("/datasets/load-default", methods=["POST"])
def load_default_kaggle_dataset():
    """Load the bundled Kaggle-schema Campus Recruitment CSV through the full pipeline."""
    default_csv = Config.DATASET_DIR / "Placement_Data_Full_Class.csv"
    if not default_csv.exists():
        return jsonify({"error": "Default dataset Placement_Data_Full_Class.csv not found."}), 404

    try:
        file_bytes = default_csv.read_bytes()
        processed = preprocess_dataset(file_bytes)
        if not processed.get("valid"):
            return jsonify({"error": "Default dataset validation failed.", "details": processed}), 400

        stored_summary = save_processed_dataset(
            filename=default_csv.name,
            processed=processed,
            replace_existing=True,
        )
        return jsonify(stored_summary), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL storage error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to load default dataset: {str(exc)}"}), 500


@datasets_bp.route("/datasets/current", methods=["GET"])
def get_current_dataset():
    """Retrieve the active dataset metadata, stats, and preview rows from MySQL."""
    try:
        limit = min(max(int(request.args.get("limit", 25)), 1), 200)
        offset = max(int(request.args.get("offset", 0)), 0)
    except ValueError:
        return jsonify({"error": "Invalid pagination parameters."}), 400

    try:
        summary = get_active_dataset_summary(preview_limit=limit, offset=offset)
        return jsonify(summary), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to fetch dataset: {str(exc)}"}), 500


@datasets_bp.route("/datasets/current", methods=["DELETE"])
def delete_current_dataset():
    """Clear the active dataset from MySQL."""
    try:
        clear_active_dataset()
        return jsonify({"cleared": True, "has_dataset": False}), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL delete error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to clear dataset: {str(exc)}"}), 500

