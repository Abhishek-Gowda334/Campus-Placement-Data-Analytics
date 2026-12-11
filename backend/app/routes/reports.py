"""Flask API routes for report previews and CSV / PDF downloads."""

from __future__ import annotations

import io

from flask import Blueprint, jsonify, request, send_file
from mysql.connector import Error as MySQLError

from app.services.reports_service import (
    generate_filtered_students_csv,
    generate_report_csv,
    generate_report_pdf,
    get_reports_bundle,
)

reports_bp = Blueprint("reports", __name__)


@reports_bp.route("/reports/summary", methods=["GET"])
def reports_summary():
    """Return live backend-generated data for all 5 reports."""
    try:
        return jsonify(get_reports_bundle()), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to load reports data: {str(exc)}"}), 500


@reports_bp.route("/reports/export/csv", methods=["GET"])
def export_report_csv():
    """Download CSV for the requested report type."""
    report_type = request.args.get("type", "overall").strip().lower()
    try:
        csv_bytes, filename = generate_report_csv(report_type)
        return send_file(
            io.BytesIO(csv_bytes),
            mimetype="text/csv; charset=utf-8",
            as_attachment=True,
            download_name=filename,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"CSV export failed: {str(exc)}"}), 500


@reports_bp.route("/reports/export/pdf", methods=["GET"])
def export_report_pdf():
    """Download formatted PDF report with KPIs, charts, key findings, and ML metrics."""
    report_type = request.args.get("type", "overall").strip().lower()
    try:
        pdf_bytes, filename = generate_report_pdf(report_type)
        return send_file(
            io.BytesIO(pdf_bytes),
            mimetype="application/pdf",
            as_attachment=True,
            download_name=filename,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"PDF export failed: {str(exc)}"}), 500


@reports_bp.route("/reports/export/students", methods=["GET"])
def export_filtered_students():
    """Download filtered student records from MySQL as CSV."""
    search = request.args.get("search", "").strip()
    specialization = request.args.get("specialization", "").strip()
    status = request.args.get("status", "").strip()
    work_experience = request.args.get("work_experience", "").strip()
    try:
        min_raw = request.args.get("min_score")
        max_raw = request.args.get("max_score")
        min_score = float(min_raw) if min_raw not in (None, "") else None
        max_score = float(max_raw) if max_raw not in (None, "") else None
    except ValueError:
        return jsonify({"error": "Invalid score range filter."}), 400

    try:
        csv_bytes, _ = generate_filtered_students_csv(
            search=search,
            specialization=specialization,
            status=status,
            work_experience=work_experience,
            min_score=min_score,
            max_score=max_score,
        )
        return send_file(
            io.BytesIO(csv_bytes),
            mimetype="text/csv; charset=utf-8",
            as_attachment=True,
            download_name="filtered_student_records.csv",
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Student export failed: {str(exc)}"}), 500

