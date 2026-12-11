from flask import Flask, jsonify
from flask_cors import CORS
from config.settings import Config
from app.routes import register_blueprints


def create_app() -> Flask:
    """Application factory for the Campus Placement Analytics backend."""
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # 25 MB max CSV upload

    CORS(
        app,
        resources={r"/api/*": {"origins": Config.CORS_ORIGINS}},
        supports_credentials=True,
    )

    register_blueprints(app)

    @app.route("/", methods=["GET"])
    def root():
        return jsonify(
            {
                "name": "Campus Placement Analytics & Prediction System API",
                "health_endpoint": "/api/health",
            }
        ), 200

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Requested API endpoint was not found."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_err):
        return jsonify({"error": "HTTP method not allowed for this endpoint."}), 405

    @app.errorhandler(413)
    def handle_payload_too_large(_err):
        return jsonify({"error": "Uploaded file exceeds the 25 MB limit."}), 413

    @app.errorhandler(500)
    def handle_internal_error(_err):
        return jsonify({"error": "An unexpected internal server error occurred."}), 500

    return app
