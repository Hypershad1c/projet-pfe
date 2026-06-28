"""Admin Routes"""
import logging
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt

logger = logging.getLogger(__name__)
admin_bp = Blueprint('admin', __name__)

def _admin_only():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    return None

# ─── Dashboard ───────────────────────────────────────────
@admin_bp.route('/dashboard', methods=['GET'])
@jwt_required()
def dashboard():
    from database import query_one
    err = _admin_only()
    if err: return err

    return jsonify({
        'users_total':         (query_one("SELECT COUNT(*) as c FROM users") or {}).get('c', 0),
        'users_active':        (query_one("SELECT COUNT(*) as c FROM users WHERE is_active=1") or {}).get('c', 0),
        'fixtures_total':      (query_one("SELECT COUNT(*) as c FROM fixtures") or {}).get('c', 0),
        'fixtures_finished':   (query_one("SELECT COUNT(*) as c FROM fixtures WHERE status='finished'") or {}).get('c', 0),
        'predictions_total':   (query_one("SELECT COUNT(*) as c FROM predictions") or {}).get('c', 0),
        'prediction_accuracy': (query_one(
            "SELECT AVG(CAST(was_correct AS FLOAT)) as acc FROM predictions WHERE was_correct IS NOT NULL"
        ) or {}).get('acc', 0),
        'teams_total':         (query_one("SELECT COUNT(*) as c FROM teams") or {}).get('c', 0),
    })

# ─── Scrape ──────────────────────────────────────────────
@admin_bp.route('/scrape', methods=['POST'])
@jwt_required()
def trigger_scrape():
    err = _admin_only()
    if err: return err

    try:
        from scraping.scraper import BotolaFixScraper
        from scraping.persist import persist_scraped_data

        scraper = BotolaFixScraper()
        result  = scraper.run()
        saved   = persist_scraped_data(result["data"])

        return jsonify({
            'status':   'success',
            'source':   result['source'],
            'season':   result['season'],
            'duration': result['duration'],
            'scraped': {
                'fixtures':  len(result['data']['fixtures']),
                'standings': len(result['data']['standings']),
            },
            'saved': saved,
        })
    except Exception:
        logger.exception("Scrape failed")
        return jsonify({'error': 'Scrape failed'}), 500

# ─── Users ───────────────────────────────────────────────
@admin_bp.route('/users', methods=['GET'])
@jwt_required()
def list_users():
    from database import query_all
    err = _admin_only()
    if err: return err

    users = query_all(
        "SELECT id, username, email, role, is_active, two_fa_enabled, "
        "created_at, last_login, failed_attempts FROM users ORDER BY created_at DESC"
    )
    return jsonify({'users': users})


@admin_bp.route('/users/<int:user_id>/toggle', methods=['POST'])
@jwt_required()
def toggle_user(user_id):
    from database import query_one, execute
    err = _admin_only()
    if err: return err

    user = query_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        return jsonify({'error': 'User not found'}), 404

    new_status = 0 if user['is_active'] else 1
    execute("UPDATE users SET is_active=? WHERE id=?", (new_status, user_id))
    return jsonify({'message': f'User {"activated" if new_status else "deactivated"}', 'is_active': new_status})

# ═══════════════════════════════════════════════════════════
# STANDINGS MANAGEMENT
# ═══════════════════════════════════════════════════════════

@admin_bp.route('/standings', methods=['GET'])
@jwt_required()
def get_standings():
    from database import query_all
    err = _admin_only()
    if err: return err

    rows = query_all("""
        SELECT s.id, s.position, s.played, s.won, s.drawn, s.lost,
               s.goals_for, s.goals_against, s.goal_diff, s.points,
               s.updated_at, t.id as team_id, t.name, t.short_name
        FROM standings s
        JOIN teams t ON s.team_id = t.id
        JOIN seasons se ON s.season_id = se.id AND se.is_current = 1
        ORDER BY s.position
    """)
    return jsonify({'standings': rows})


@admin_bp.route('/standings/<int:standing_id>', methods=['PUT'])
@jwt_required()
def update_standing(standing_id):
    from database import query_one, execute
    err = _admin_only()
    if err: return err

    data = request.get_json()
    row  = query_one("SELECT * FROM standings WHERE id=?", (standing_id,))
    if not row:
        return jsonify({'error': 'Standing not found'}), 404

    # Only allow updating these fields
    allowed = ['position', 'played', 'won', 'drawn', 'lost', 'goals_for', 'goals_against', 'points']
    updates = {k: data[k] for k in allowed if k in data}

    if not updates:
        return jsonify({'error': 'No valid fields provided'}), 400

    # Auto-calculate goal_diff and points if not explicitly provided
    won    = updates.get('won',    row['won'])
    drawn  = updates.get('drawn',  row['drawn'])
    lost   = updates.get('lost',   row['lost'])
    gf     = updates.get('goals_for',     row['goals_for'])
    ga     = updates.get('goals_against', row['goals_against'])

    updates['goal_diff'] = gf - ga
    if 'points' not in updates:
        updates['points'] = won * 3 + drawn

    set_clause = ', '.join(f"{k}=?" for k in updates)
    set_clause += ", updated_at=datetime('now')"
    values = list(updates.values()) + [standing_id]

    execute(f"UPDATE standings SET {set_clause} WHERE id=?", values)
    updated = query_one("SELECT * FROM standings WHERE id=?", (standing_id,))
    return jsonify({'message': 'Standing updated', 'standing': updated})

# ═══════════════════════════════════════════════════════════
# FIXTURES MANAGEMENT
# ═══════════════════════════════════════════════════════════

@admin_bp.route('/fixtures', methods=['GET'])
@jwt_required()
def get_fixtures():
    from database import query_all
    err = _admin_only()
    if err: return err

    status = request.args.get('status')   # finished | scheduled | all
    limit  = min(int(request.args.get('limit', 100)), 200)

    params = []
    where  = ""
    if status and status != 'all':
        where = "WHERE f.status=?"
        params.append(status)
    params.append(limit)

    rows = query_all(f"""
        SELECT f.id, f.match_date, f.matchweek, f.status,
               f.home_goals, f.away_goals, f.venue,
               ht.id as home_team_id, ht.name as home_team,
               at.id as away_team_id, at.name as away_team
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
        JOIN seasons se ON f.season_id = se.id AND se.is_current = 1
        {where}
        ORDER BY f.match_date DESC
        LIMIT ?
    """, tuple(params))
    return jsonify({'fixtures': rows})


@admin_bp.route('/fixtures', methods=['POST'])
@jwt_required()
def create_fixture():
    from database import query_one, execute
    err = _admin_only()
    if err: return err

    data = request.get_json()
    required = ['home_team_id', 'away_team_id', 'match_date']
    for f in required:
        if f not in data:
            return jsonify({'error': f'Missing field: {f}'}), 400

    season = query_one("SELECT id FROM seasons WHERE is_current=1")
    if not season:
        return jsonify({'error': 'No current season found'}), 400

    fixture_id = execute("""
        INSERT INTO fixtures
            (season_id, home_team_id, away_team_id, match_date,
             matchweek, status, home_goals, away_goals, venue)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        season['id'],
        data['home_team_id'],
        data['away_team_id'],
        data['match_date'],
        data.get('matchweek'),
        data.get('status', 'scheduled'),
        data.get('home_goals'),
        data.get('away_goals'),
        data.get('venue', ''),
    ))

    fixture = query_one("SELECT * FROM fixtures WHERE id=?", (fixture_id,))
    return jsonify({'message': 'Fixture created', 'fixture': fixture}), 201


@admin_bp.route('/fixtures/<int:fixture_id>', methods=['PUT'])
@jwt_required()
def update_fixture(fixture_id):
    from database import query_one, execute
    err = _admin_only()
    if err: return err

    data    = request.get_json()
    fixture = query_one("SELECT * FROM fixtures WHERE id=?", (fixture_id,))
    if not fixture:
        return jsonify({'error': 'Fixture not found'}), 404

    allowed = ['match_date', 'matchweek', 'status', 'home_goals', 'away_goals', 'venue',
               'home_team_id', 'away_team_id']
    updates = {k: data[k] for k in allowed if k in data}

    if not updates:
        return jsonify({'error': 'No valid fields provided'}), 400

    # Auto-set status to finished if scores provided
    if 'home_goals' in updates and 'away_goals' in updates and 'status' not in updates:
        updates['status'] = 'finished'

    set_clause = ', '.join(f"{k}=?" for k in updates)
    values     = list(updates.values()) + [fixture_id]

    execute(f"UPDATE fixtures SET {set_clause} WHERE id=?", values)
    updated = query_one("""
        SELECT f.*, ht.name as home_team, at.name as away_team
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
        WHERE f.id=?
    """, (fixture_id,))
    return jsonify({'message': 'Fixture updated', 'fixture': updated})


@admin_bp.route('/fixtures/<int:fixture_id>', methods=['DELETE'])
@jwt_required()
def delete_fixture(fixture_id):
    from database import query_one, execute
    err = _admin_only()
    if err: return err

    fixture = query_one("SELECT id FROM fixtures WHERE id=?", (fixture_id,))
    if not fixture:
        return jsonify({'error': 'Fixture not found'}), 404

    execute("DELETE FROM fixtures WHERE id=?", (fixture_id,))
    return jsonify({'message': 'Fixture deleted'})


# ─── Teams list (for dropdowns) ──────────────────────────
@admin_bp.route('/teams', methods=['GET'])
@jwt_required()
def get_teams():
    from database import query_all
    err = _admin_only()
    if err: return err

    teams = query_all(
        "SELECT id, name, short_name FROM teams WHERE league='Botola Pro' ORDER BY name"
    )
    return jsonify({'teams': teams})