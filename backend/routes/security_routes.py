"""Security Routes"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from database import query_all, query_one

security_bp = Blueprint('security', __name__)

def admin_required():
    claims = get_jwt()
    return claims.get('role') == 'admin'


@security_bp.route('/logs', methods=['GET'])
@jwt_required()
def get_logs():
    if not admin_required():
        return jsonify({'error': 'Admin only'}), 403
    
    limit = min(int(request.args.get('limit', 50)), 200)
    severity = request.args.get('severity')
    
    if severity:
        logs = query_all(
            "SELECT * FROM security_logs WHERE severity=? ORDER BY created_at DESC LIMIT ?",
            (severity, limit)
        )
    else:
        logs = query_all(
            "SELECT * FROM security_logs ORDER BY created_at DESC LIMIT ?",
            (limit,)
        )
    return jsonify({'logs': logs})


@security_bp.route('/stats', methods=['GET'])
@jwt_required()
def security_stats():
    if not admin_required():
        return jsonify({'error': 'Admin only'}), 403

    stats = {
        'total_logins': (query_one(
            "SELECT COUNT(*) as cnt FROM security_logs WHERE event_type='login'"
        ) or {}).get('cnt', 0),
        'failed_logins_24h': (query_one(
            """SELECT COUNT(*) as cnt FROM security_logs
               WHERE event_type='failed_login'
               AND created_at > datetime('now', '-24 hours')"""
        ) or {}).get('cnt', 0),
        'suspicious_ips': (query_one(
            """SELECT COUNT(DISTINCT ip_address) as cnt FROM security_logs
               WHERE event_type='suspicious_login'
               AND created_at > datetime('now', '-24 hours')"""
        ) or {}).get('cnt', 0),
        'locked_accounts': (query_one(
            "SELECT COUNT(*) as cnt FROM users WHERE locked_until > datetime('now')"
        ) or {}).get('cnt', 0),
        'critical_events_7d': (query_one(
            """SELECT COUNT(*) as cnt FROM security_logs
               WHERE severity='critical'
               AND created_at > datetime('now', '-7 days')"""
        ) or {}).get('cnt', 0),
    }

    # Top IPs with failures
    top_ips = query_all(
        """SELECT ip_address, COUNT(*) as attempts
           FROM security_logs WHERE event_type='failed_login'
           AND created_at > datetime('now', '-24 hours')
           GROUP BY ip_address ORDER BY attempts DESC LIMIT 10"""
    )
    stats['top_failed_ips'] = top_ips

    # Hourly login activity (last 24h)
    hourly = query_all(
        """SELECT strftime('%H', created_at) as hour, COUNT(*) as count
           FROM security_logs WHERE event_type='login'
           AND created_at > datetime('now', '-24 hours')
           GROUP BY hour ORDER BY hour"""
    )
    stats['hourly_logins'] = hourly

    return jsonify({'stats': stats})


"""Admin Routes"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt

admin_bp = Blueprint('admin', __name__)


@admin_bp.route('/dashboard', methods=['GET'])
@jwt_required()
def dashboard():
    from database import query_one, query_all
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    return jsonify({
        'users_total': (query_one("SELECT COUNT(*) as c FROM users") or {}).get('c', 0),
        'users_active': (query_one("SELECT COUNT(*) as c FROM users WHERE is_active=1") or {}).get('c', 0),
        'fixtures_total': (query_one("SELECT COUNT(*) as c FROM fixtures") or {}).get('c', 0),
        'fixtures_finished': (query_one("SELECT COUNT(*) as c FROM fixtures WHERE status='finished'") or {}).get('c', 0),
        'predictions_total': (query_one("SELECT COUNT(*) as c FROM predictions") or {}).get('c', 0),
        'prediction_accuracy': (query_one(
            "SELECT AVG(CAST(was_correct AS FLOAT)) as acc FROM predictions WHERE was_correct IS NOT NULL"
        ) or {}).get('acc', 0),
        'teams_total': (query_one("SELECT COUNT(*) as c FROM teams") or {}).get('c', 0),
    })


@admin_bp.route('/scrape', methods=['POST'])
@jwt_required()
def trigger_scrape():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    from scraping.scraper import BotolaScraper, persist_scraped_data
    scraper = BotolaScraper()
    data = scraper.full_scrape()
    saved = persist_scraped_data(data)
    return jsonify({'status': 'success', 'scraped': data, 'saved': saved})


@admin_bp.route('/users', methods=['GET'])
@jwt_required()
def list_users():
    from database import query_all
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    users = query_all(
        "SELECT id, username, email, role, is_active, two_fa_enabled, created_at, last_login, failed_attempts FROM users ORDER BY created_at DESC"
    )
    return jsonify({'users': users})
