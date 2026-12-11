from app.routes.health import health_bp
from app.routes.datasets import datasets_bp
from app.routes.analytics import analytics_bp
from app.routes.ml import ml_bp
from app.routes.reports import reports_bp


def register_blueprints(app):
    """Register all API blueprints with the Flask application."""
    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(datasets_bp, url_prefix="/api")
    app.register_blueprint(analytics_bp, url_prefix="/api")
    app.register_blueprint(ml_bp, url_prefix="/api")
    app.register_blueprint(reports_bp, url_prefix="/api")
