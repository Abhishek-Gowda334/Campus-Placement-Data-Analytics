from datetime import datetime, timezone
from flask import Blueprint, jsonify
from app.db import check_db_connection
from config.settings import Config

health_bp = Blueprint("health", __name__)


@health_bp.route("/health", methods=["GET"])
def health_check():
    """Verify Flask backend readiness and MySQL database connectivity."""
    db_connected, db_message = check_db_connection()
    return jsonify(
        {
            "status": "ok",
            "service": "Campus Placement Analytics & Prediction API",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "database": {
                "engine": "MySQL",
                "host": Config.MYSQL_HOST,
                "port": Config.MYSQL_PORT,
                "database": Config.MYSQL_DATABASE,
                "connected": db_connected,
                "message": db_message,
            },
        }
    ), 200


@health_bp.route("/overview", methods=["GET"])
def system_status():
    """Return system readiness metadata across database, analytics, ML, and exports."""
    db_connected, db_message = check_db_connection()
    return jsonify(
        {
            "project": "Campus Placement Analytics & Prediction System",
            "status": "operational",
            "database_connected": db_connected,
            "database_message": db_message,
            "modules": [
                {"name": "CSV Ingestion & Pandas Pipeline", "status": "active"},
                {"name": "MySQL Normalized Analytics", "status": "active" if db_connected else "waiting_for_db"},
                {"name": "Scikit-learn Placement Prediction", "status": "active"},
                {"name": "PDF & CSV Report Exports", "status": "active"},
            ],
        }
    ), 200
