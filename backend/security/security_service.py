"""
Security Service
- bcrypt password hashing
- AES-256 encryption for sensitive data
- TOTP 2FA
- Brute force / suspicious login detection
- Login event logging
"""

import os
import json
import hashlib
import hmac
import base64
import logging
from datetime import datetime, timedelta
from typing import Optional, Tuple

import bcrypt
import pyotp
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from database import query_one, query_all, execute

logger = logging.getLogger(__name__)

# ─── AES-256-GCM Encryption ───────────────────────────────

def _get_aes_key() -> bytes:
    key = os.getenv('AES_KEY', 'botola-aes-32-byte-key-change!!!')
    return hashlib.sha256(key.encode()).digest()  # Always 32 bytes


def aes_encrypt(plaintext: str) -> str:
    """Encrypt a string with AES-256-GCM, returns base64 nonce+ciphertext"""
    key = _get_aes_key()
    aesgcm = AESGCM(key)
    nonce = os.urandom(12)
    ct = aesgcm.encrypt(nonce, plaintext.encode(), None)
    return base64.b64encode(nonce + ct).decode()


def aes_decrypt(token: str) -> str:
    """Decrypt AES-256-GCM token"""
    key = _get_aes_key()
    aesgcm = AESGCM(key)
    raw = base64.b64decode(token)
    nonce, ct = raw[:12], raw[12:]
    return aesgcm.decrypt(nonce, ct, None).decode()


# ─── Password Hashing ─────────────────────────────────────

def hash_password(password: str) -> str:
    rounds = int(os.getenv('BCRYPT_ROUNDS', 12))
    salt = bcrypt.gensalt(rounds=rounds)
    return bcrypt.hashpw(password.encode(), salt).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except Exception:
        return False


def validate_password_strength(password: str) -> Tuple[bool, str]:
    """Enforce password policy"""
    if len(password) < 8:
        return False, "Password must be at least 8 characters"
    if not any(c.isupper() for c in password):
        return False, "Password must contain uppercase letter"
    if not any(c.isdigit() for c in password):
        return False, "Password must contain a digit"
    return True, "OK"


# ─── TOTP 2FA ─────────────────────────────────────────────

def generate_2fa_secret() -> str:
    secret = pyotp.random_base32()
    return aes_encrypt(secret)  # Store encrypted


def get_2fa_uri(encrypted_secret: str, username: str) -> str:
    secret = aes_decrypt(encrypted_secret)
    totp = pyotp.TOTP(secret)
    return totp.provisioning_uri(username, issuer_name="Botola Secure Analytics")


def verify_2fa_token(encrypted_secret: str, token: str) -> bool:
    try:
        secret = aes_decrypt(encrypted_secret)
        totp = pyotp.TOTP(secret)
        return totp.verify(token, valid_window=1)
    except Exception:
        return False


# ─── Brute Force Protection ───────────────────────────────

MAX_ATTEMPTS = int(os.getenv('MAX_LOGIN_ATTEMPTS', 5))
LOCKOUT_SECONDS = int(os.getenv('LOCKOUT_DURATION', 900))


def check_account_locked(user: dict) -> Tuple[bool, Optional[int]]:
    """Returns (is_locked, seconds_remaining)"""
    if user.get('locked_until'):
        locked_until = datetime.fromisoformat(user['locked_until'])
        if datetime.utcnow() < locked_until:
            remaining = int((locked_until - datetime.utcnow()).total_seconds())
            return True, remaining
        else:
            # Unlock
            execute(
                "UPDATE users SET locked_until=NULL, failed_attempts=0 WHERE id=?",
                (user['id'],)
            )
    return False, None


def record_failed_login(user_id: int, ip: str, user_agent: str = ''):
    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        return
    
    new_attempts = (user.get('failed_attempts') or 0) + 1
    
    if new_attempts >= MAX_ATTEMPTS:
        locked_until = (datetime.utcnow() + timedelta(seconds=LOCKOUT_SECONDS)).isoformat()
        execute(
            "UPDATE users SET failed_attempts=?, locked_until=? WHERE id=?",
            (new_attempts, locked_until, user_id)
        )
        log_security_event(user_id, 'account_locked', ip, user_agent,
                          {'reason': 'too_many_failed_attempts', 'attempts': new_attempts},
                          severity='critical')
    else:
        execute("UPDATE users SET failed_attempts=? WHERE id=?", (new_attempts, user_id))
        log_security_event(user_id, 'failed_login', ip, user_agent,
                          {'attempts': new_attempts}, severity='warning')


def record_successful_login(user_id: int, ip: str, user_agent: str = ''):
    execute(
        "UPDATE users SET failed_attempts=0, locked_until=NULL, last_login=? WHERE id=?",
        (datetime.utcnow().isoformat(), user_id)
    )
    log_security_event(user_id, 'login', ip, user_agent, {}, severity='info')


# ─── IP Suspicious Detection ──────────────────────────────

def is_suspicious_ip(ip: str) -> bool:
    """Flag IPs with many failed logins across accounts"""
    one_hour_ago = (datetime.utcnow() - timedelta(hours=1)).isoformat()
    result = query_one(
        """SELECT COUNT(*) as cnt FROM security_logs
           WHERE ip_address=? AND event_type='failed_login' AND created_at > ?""",
        (ip, one_hour_ago)
    )
    return (result['cnt'] if result else 0) >= 10


# ─── Security Event Logging ───────────────────────────────

def log_security_event(user_id: Optional[int], event_type: str,
                        ip: str, user_agent: str,
                        details: dict, severity: str = 'info'):
    try:
        execute(
            """INSERT INTO security_logs
               (user_id, event_type, ip_address, user_agent, details, severity)
               VALUES (?,?,?,?,?,?)""",
            (user_id, event_type, ip, user_agent, json.dumps(details), severity)
        )
    except Exception as e:
        logger.error(f"Failed to log security event: {e}")


# ─── XSS / SQL Injection sanitization ────────────────────

import re

XSS_PATTERN = re.compile(r'[<>"\']|javascript:|on\w+=', re.IGNORECASE)

def sanitize_input(value: str) -> str:
    """Basic XSS prevention"""
    if not isinstance(value, str):
        return value
    return XSS_PATTERN.sub('', value).strip()


def is_sql_injection_attempt(value: str) -> bool:
    """Detect obvious SQL injection patterns"""
    patterns = [
        r"(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE)\b)",
        r"(--|;|/\*|\*/)",
        r"(\bOR\b\s*\d+\s*=\s*\d+)",
        r"(\bAND\b\s*\d+\s*=\s*\d+)",
    ]
    for p in patterns:
        if re.search(p, value, re.IGNORECASE):
            return True
    return False
