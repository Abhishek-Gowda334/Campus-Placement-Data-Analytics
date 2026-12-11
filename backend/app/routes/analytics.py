"""Flask API routes serving SQL-computed placement & salary analytics from MySQL."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from mysql.connector import Error as MySQLError

from app.services.analytics_service import (
    get_full_analytics_summary,
    get_overview_dashboard_data,
    get_placement_analytics,
    get_salary_analytics,
    get_students_directory,
)

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.route("/analytics/overview", methods=["GET"])
def overview_dashboard():
    """Return Overview dashboard KPIs, 5 chart datasets, and recent dataset activity."""
    try:
        return jsonify(get_overview_dashboard_data()), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to load overview analytics: {str(exc)}"}), 500


@analytics_bp.route("/analytics/summary", methods=["GET"])
def analytics_summary():
    """Return combined SQL-based placement, salary, and student cohort analytics."""
    try:
        return jsonify(get_full_analytics_summary()), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to run SQL summary analytics: {str(exc)}"}), 500


@analytics_bp.route("/analytics/placement", methods=["GET"])
def placement_analytics():
    """Return SQL-based placement percentage and driver breakdowns."""
    try:
        return jsonify(get_placement_analytics()), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to run placement analytics: {str(exc)}"}), 500


@analytics_bp.route("/analytics/salary", methods=["GET"])
def salary_analytics():
    """Return SQL-based salary comparisons and academic-salary relationships."""
    specialization = request.args.get("specialization", "").strip()
    work_experience = request.args.get("work_experience", "").strip()
    academic_band = request.args.get("academic_band", "").strip()
    gender = request.args.get("gender", "").strip()

    try:
        return (
            jsonify(
                get_salary_analytics(
                    specialization=specialization,
                    work_experience=work_experience,
                    academic_band=academic_band,
                    gender=gender,
                )
            ),
            200,
        )
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to run salary analytics: {str(exc)}"}), 500


@analytics_bp.route("/analytics/students", methods=["GET"])
def students_analytics():
    """Return joined student records from MySQL with SQL-side filtering."""
    try:
        limit = min(max(int(request.args.get("limit", 25)), 1), 200)
        offset = max(int(request.args.get("offset", 0)), 0)
        min_score_raw = request.args.get("min_score")
        max_score_raw = request.args.get("max_score")
        min_score = float(min_score_raw) if min_score_raw not in (None, "") else None
        max_score = float(max_score_raw) if max_score_raw not in (None, "") else None
    except ValueError:
        return jsonify({"error": "Invalid pagination or score range parameters."}), 400

    search = request.args.get("search", "").strip()
    specialization = request.args.get("specialization", "").strip()
    status = request.args.get("status", "").strip()
    work_experience = request.args.get("work_experience", "").strip()

    try:
        data = get_students_directory(
            search=search,
            specialization=specialization,
            status=status,
            work_experience=work_experience,
            min_score=min_score,
            max_score=max_score,
            limit=limit,
            offset=offset,
        )
        return jsonify(data), 200
    except MySQLError as exc:
        return jsonify({"error": f"MySQL query error: {exc.msg}"}), 500
    except Exception as exc:
        return jsonify({"error": f"Failed to query students: {str(exc)}"}), 500

