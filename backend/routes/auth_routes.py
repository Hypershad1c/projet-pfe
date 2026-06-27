"""
Auth Routes - Register, Login, 2FA, JWT refresh
"""

from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity, get_jwt
)
from datetime import datetime
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import query_one, execute
from security.security_service import (
    hash_password, verify_password, validate_password_strength,
    generate_2fa_secret, get_2fa_uri, verify_2fa_token,
    check_account_locked, record_failed_login, record_successful_login,
    log_security_event, sanitize_input, is_suspicious_ip
)

auth_bp = Blueprint('auth', __name__)

def get_client_ip():
    return (request.headers.get('X-Forwarded-For', request.remote_addr) or '').split(',')[0].strip()


# ─── Register ─────────────────────────────────────────────
@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}
    
    username = sanitize_input(data.get('username', ''))
    email = sanitize_input(data.get('email', ''))
    password = data.get('password', '')

    if not username or not email or not password:
        return jsonify({'error': 'All fields required'}), 400

    if len(username) < 3 or len(username) > 30:
        return jsonify({'error': 'Username must be 3-30 characters'}), 400

    valid, msg = validate_password_strength(password)
    if not valid:
        return jsonify({'error': msg}), 400

    # Check existing
    if query_one("SELECT id FROM users WHERE email=?", (email,)):
        return jsonify({'error': 'Email already registered'}), 409
    if query_one("SELECT id FROM users WHERE username=?", (username,)):
        return jsonify({'error': 'Username taken'}), 409

    user_id = execute(
        "INSERT INTO users (username, email, password_hash) VALUES (?,?,?)",
        (username, email, hash_password(password))
    )

    log_security_event(user_id, 'register', get_client_ip(),
                       request.headers.get('User-Agent', ''), {})

    return jsonify({'message': 'Account created successfully', 'user_id': user_id}), 201


# ─── Login ────────────────────────────────────────────────
@auth_bp.route('/login', methods=['POST'])
def login():
    ip = get_client_ip()
    
    # Suspicious IP check
    if is_suspicious_ip(ip):
        log_security_event(None, 'suspicious_login', ip,
                           request.headers.get('User-Agent', ''),
                           {'reason': 'high_failure_rate'}, severity='critical')
        return jsonify({'error': 'Too many failed attempts from this IP'}), 429

    data = request.get_json(silent=True) or {}
    email = sanitize_input(data.get('email', ''))
    password = data.get('password', '')
    totp_token = data.get('totp_token')

    if not email or not password:
        return jsonify({'error': 'Email and password required'}), 400

    user = query_one("SELECT * FROM users WHERE email=?", (email,))
    if not user:
        return jsonify({'error': 'Invalid credentials'}), 401

    # Account lock check
    locked, remaining = check_account_locked(user)
    if locked:
        return jsonify({
            'error': f'Account locked. Try again in {remaining} seconds',
            'locked_until': remaining
        }), 423

    if not verify_password(password, user['password_hash']):
        record_failed_login(user['id'], ip, request.headers.get('User-Agent', ''))
        return jsonify({'error': 'Invalid credentials'}), 401

    # 2FA check
    if user['two_fa_enabled']:
        if not totp_token:
            return jsonify({'error': '2FA token required', 'requires_2fa': True}), 200
        if not verify_2fa_token(user['two_fa_secret'], totp_token):
            record_failed_login(user['id'], ip, request.headers.get('User-Agent', ''))
            return jsonify({'error': 'Invalid 2FA token'}), 401

    if not user['is_active']:
        return jsonify({'error': 'Account disabled'}), 403

    record_successful_login(user['id'], ip, request.headers.get('User-Agent', ''))

    access_token = create_access_token(
        identity=str(user['id']),
        additional_claims={'role': user['role'], 'username': user['username']}
    )
    refresh_token = create_refresh_token(identity=str(user['id']))

    return jsonify({
        'access_token': access_token,
        'refresh_token': refresh_token,
        'user': {
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'role': user['role'],
            'two_fa_enabled': bool(user['two_fa_enabled'])
        }
    })


# ─── Refresh Token ────────────────────────────────────────
@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    access_token = create_access_token(
        identity=user_id,
        additional_claims={'role': user['role'], 'username': user['username']}
    )
    return jsonify({'access_token': access_token})


# ─── Setup 2FA ────────────────────────────────────────────
@auth_bp.route('/2fa/setup', methods=['POST'])
@jwt_required()
def setup_2fa():
    user_id = get_jwt_identity()
    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        return jsonify({'error': 'User not found'}), 404

    secret_encrypted = generate_2fa_secret()
    uri = get_2fa_uri(secret_encrypted, user['username'])

    # Store temporarily, not enabled yet
    execute("UPDATE users SET two_fa_secret=? WHERE id=?", (secret_encrypted, user_id))

    return jsonify({
        'qr_uri': uri,
        'message': 'Scan QR code with authenticator app, then confirm with /2fa/confirm'
    })


@auth_bp.route('/2fa/confirm', methods=['POST'])
@jwt_required()
def confirm_2fa():
    user_id = get_jwt_identity()
    token = (request.get_json(silent=True) or {}).get('token', '')

    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user or not user['two_fa_secret']:
        return jsonify({'error': '2FA not set up yet'}), 400

    if not verify_2fa_token(user['two_fa_secret'], token):
        return jsonify({'error': 'Invalid token'}), 400

    execute("UPDATE users SET two_fa_enabled=1 WHERE id=?", (user_id,))
    log_security_event(int(user_id), '2fa_enabled', get_client_ip(),
                       request.headers.get('User-Agent', ''), {})
    return jsonify({'message': '2FA enabled successfully'})


@auth_bp.route('/2fa/disable', methods=['POST'])
@jwt_required()
def disable_2fa():
    user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    
    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not verify_password(data.get('password', ''), user['password_hash']):
        return jsonify({'error': 'Password incorrect'}), 401

    execute("UPDATE users SET two_fa_enabled=0, two_fa_secret=NULL WHERE id=?", (user_id,))
    return jsonify({'message': '2FA disabled'})


# ─── Me ───────────────────────────────────────────────────
@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = query_one(
        "SELECT id, username, email, role, two_fa_enabled, created_at, last_login FROM users WHERE id=?",
        (user_id,)
    )
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user})


# ─── Logout (client-side token discard) ──────────────────
@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    user_id = get_jwt_identity()
    log_security_event(int(user_id), 'logout', get_client_ip(),
                       request.headers.get('User-Agent', ''), {})
    return jsonify({'message': 'Logged out'})
