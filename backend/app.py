"""
BOTOLA SECURE ANALYTICS - Flask Backend
Production-ready REST API with JWT, 2FA, ML predictions
"""

import os
import logging
from datetime import timedelta
from flask import Flask, jsonify, g
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv

from database import init_db
from routes.auth_routes import auth_bp
from routes.team_routes import team_bp
from routes.fixture_routes import fixture_bp
from routes.prediction_routes import prediction_bp
from routes.security_routes import security_bp
from routes.admin_routes import admin_bp

load_dotenv()

# ─── Logging ───────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s: %(message)s'
)
logger = logging.getLogger(__name__)


def create_app():
    app = Flask(__name__)

    # ─── Config ────────────────────────────────────────────
    app.config.update(
        SECRET_KEY=os.getenv('SECRET_KEY', 'botola-secret-change-in-prod'),
        JWT_SECRET_KEY=os.getenv('JWT_SECRET_KEY', 'jwt-secret-change-in-prod'),
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(hours=1),
        JWT_REFRESH_TOKEN_EXPIRES=timedelta(days=30),
        DATABASE_URL=os.getenv('DATABASE_URL', 'sqlite:///botola.db'),
        AES_KEY=os.getenv('AES_KEY', 'botola-aes-32-byte-key-change!'),
        BCRYPT_ROUNDS=int(os.getenv('BCRYPT_ROUNDS', 12)),
        MAX_LOGIN_ATTEMPTS=int(os.getenv('MAX_LOGIN_ATTEMPTS', 5)),
        LOCKOUT_DURATION=int(os.getenv('LOCKOUT_DURATION', 900)),  # 15 min
        CORS_ORIGINS=os.getenv('CORS_ORIGINS', 'http://localhost:3000').split(','),
    )

    # ─── Fail-fast on default secrets in production ────────
    debug_mode = os.getenv('FLASK_DEBUG', 'false').lower() == 'true'
    insecure_defaults = {
        'botola-secret-change-in-prod', 'jwt-secret-change-in-prod',
        'botola-aes-32-byte-key-change!', 'change-in-production',
        'change-jwt-in-production', 'botola-aes-256-key-change-this!!',
    }
    if not debug_mode:
        for key in ('SECRET_KEY', 'JWT_SECRET_KEY', 'AES_KEY'):
            value = os.getenv(key)
            if not value or value in insecure_defaults:
                raise RuntimeError(
                    f"{key} must be set to a non-default value when FLASK_DEBUG is not true"
                )

    # ─── Extensions ────────────────────────────────────────
    CORS(app, origins=app.config['CORS_ORIGINS'],
         supports_credentials=True,
         expose_headers=['X-RateLimit-Remaining'])

    jwt = JWTManager(app)

    limiter = Limiter(
        get_remote_address,
        app=app,
        default_limits=["200 per hour", "30 per minute"],
        storage_uri=os.getenv('RATELIMIT_STORAGE_URI', os.getenv('REDIS_URL', 'memory://')),
        strategy="fixed-window"
    )
    app.extensions['limiter'] = limiter

    # ─── Database ──────────────────────────────────────────
    with app.app_context():
        init_db(app)
        logger.info("Database initialized")

    # ─── Blueprints ────────────────────────────────────────
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(team_bp, url_prefix='/api/teams')
    app.register_blueprint(fixture_bp, url_prefix='/api/fixtures')
    app.register_blueprint(prediction_bp, url_prefix='/api/predictions')
    app.register_blueprint(security_bp, url_prefix='/api/security')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')

    # ─── Security Headers ──────────────────────────────────
    @app.after_request
    def add_security_headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
        response.headers['Content-Security-Policy'] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline';"
        )
        return response

    # ─── Error Handlers ────────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Resource not found'}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({'error': 'Method not allowed'}), 405

    @app.errorhandler(429)
    def ratelimit_handler(e):
        return jsonify({'error': 'Too many requests', 'retry_after': str(e.description)}), 429

    @app.errorhandler(500)
    def server_error(e):
        logger.error(f"Internal error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return jsonify({'error': 'Token expired', 'code': 'TOKEN_EXPIRED'}), 401

    @jwt.unauthorized_loader
    def missing_token(reason):
        return jsonify({'error': 'Authorization required', 'code': 'MISSING_TOKEN'}), 401

    # ─── Health Check ──────────────────────────────────────
    @app.route('/api/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'Botola Secure Analytics'})

    logger.info("Botola Secure Analytics API started")
    return app


if __name__ == '__main__':
    app = create_app()
    app.run(
        host='0.0.0.0',
        port=int(os.getenv('PORT', 5000)),
        debug=os.getenv('FLASK_DEBUG', 'false').lower() == 'true'
    )

