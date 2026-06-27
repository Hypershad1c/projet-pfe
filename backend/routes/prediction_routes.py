"""
Prediction Routes
"""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import query_one, query_all, execute
from ml.prediction_engine import get_engine, generate_synthetic_botola_data

prediction_bp = Blueprint('predictions', __name__)


def _build_match_features(home_id: int, away_id: int) -> dict:
    """Build feature dict for ML model from DB"""
    season = query_one("SELECT id FROM seasons WHERE is_current=1")
    if not season:
        return {}
    sid = season['id']

    def team_stats(team_id):
        st = query_one(
            "SELECT * FROM standings WHERE team_id=? AND season_id=?",
            (team_id, sid)
        ) or {}
        played = max(st.get('played', 1), 1)
        return {
            'position': st.get('position', 8),
            'win_rate': (st.get('won', 0)) / played,
            'goals_scored_avg': (st.get('goals_for', 0)) / played,
            'goals_conceded_avg': (st.get('goals_against', 0)) / played,
        }

    h = team_stats(home_id)
    a = team_stats(away_id)

    # Form from last 5 matches
    def form_points(team_id):
        results = query_all(
            """SELECT home_team_id, away_team_id, home_goals, away_goals
               FROM fixtures WHERE status='finished'
               AND (home_team_id=? OR away_team_id=?)
               ORDER BY match_date DESC LIMIT 5""",
            (team_id, team_id)
        )
        pts = 0
        for r in results:
            if r['home_team_id'] == team_id:
                if r['home_goals'] > r['away_goals']: pts += 3
                elif r['home_goals'] == r['away_goals']: pts += 1
            else:
                if r['away_goals'] > r['home_goals']: pts += 3
                elif r['home_goals'] == r['away_goals']: pts += 1
        return pts / max(len(results) * 3, 1)  # normalized

    # H2H
    h2h = query_all(
        """SELECT home_goals, away_goals, home_team_id FROM fixtures
           WHERE status='finished'
           AND ((home_team_id=? AND away_team_id=?) OR (home_team_id=? AND away_team_id=?))
           ORDER BY match_date DESC LIMIT 10""",
        (home_id, away_id, away_id, home_id)
    )

    h2h_hw = h2h_d = h2h_aw = 0
    for m in h2h:
        if m['home_team_id'] == home_id:
            if m['home_goals'] > m['away_goals']: h2h_hw += 1
            elif m['home_goals'] == m['away_goals']: h2h_d += 1
            else: h2h_aw += 1
        else:
            if m['away_goals'] > m['home_goals']: h2h_hw += 1
            elif m['home_goals'] == m['away_goals']: h2h_d += 1
            else: h2h_aw += 1

    total_h2h = max(len(h2h), 1)

    return {
        'home_form': form_points(home_id),
        'away_form': form_points(away_id),
        'home_goals_scored_avg': h['goals_scored_avg'],
        'home_goals_conceded_avg': h['goals_conceded_avg'],
        'away_goals_scored_avg': a['goals_scored_avg'],
        'away_goals_conceded_avg': a['goals_conceded_avg'],
        'home_position': h['position'],
        'away_position': a['position'],
        'home_win_rate': h['win_rate'],
        'away_win_rate': a['win_rate'],
        'home_home_win_rate': h['win_rate'] * 1.2,
        'away_away_win_rate': a['win_rate'] * 0.8,
        'h2h_home_wins': h2h_hw / total_h2h,
        'h2h_draws': h2h_d / total_h2h,
        'h2h_away_wins': h2h_aw / total_h2h,
        'h2h_home_goals_avg': sum(m['home_goals'] or 0 for m in h2h) / total_h2h,
        'h2h_away_goals_avg': sum(m['away_goals'] or 0 for m in h2h) / total_h2h,
    }


@prediction_bp.route('/predict', methods=['POST'])
@jwt_required()
def predict_match():
    data = request.get_json(silent=True) or {}
    home_id = data.get('home_team_id')
    away_id = data.get('away_team_id')
    fixture_id = data.get('fixture_id')

    if not home_id or not away_id:
        return jsonify({'error': 'home_team_id and away_team_id required'}), 400

    if home_id == away_id:
        return jsonify({'error': 'home_team_id and away_team_id must differ'}), 400

    home = query_one("SELECT * FROM teams WHERE id=?", (home_id,))
    away = query_one("SELECT * FROM teams WHERE id=?", (away_id,))
    if not home or not away:
        return jsonify({'error': 'Team not found'}), 404

    engine = get_engine()
    features = _build_match_features(home_id, away_id)
    prediction = engine.predict_match(home['name'], away['name'], features)

    # Save prediction
    ens = prediction['ensemble']
    pred_id = execute(
        """INSERT INTO predictions
           (fixture_id, user_id, model_used,
            home_win_prob, draw_prob, away_win_prob,
            predicted_home_goals, predicted_away_goals,
            predicted_winner, confidence_score)
           VALUES (?,?,?,?,?,?,?,?,?,?)""",
        (fixture_id, get_jwt_identity(), 'ensemble',
         ens['home_win_prob'], ens['draw_prob'], ens['away_win_prob'],
         prediction.get('predicted_home_goals'),
         prediction.get('predicted_away_goals'),
         ens['predicted_winner'], ens['confidence_score'])
    )

    prediction['prediction_id'] = pred_id
    return jsonify(prediction)


@prediction_bp.route('/train', methods=['POST'])
@jwt_required()
def train_models():
    """Train models - admin only via JWT role"""
    from flask_jwt_extended import get_jwt
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    # Try DB data first
    fixtures = query_all(
        """SELECT f.*, ht.name as home_team, at.name as away_team
           FROM fixtures f
           JOIN teams ht ON f.home_team_id = ht.id
           JOIN teams at ON f.away_team_id = at.id
           WHERE f.status='finished' AND f.home_goals IS NOT NULL"""
    )

    engine = get_engine()

    if len(fixtures) >= 30:
        result = engine.train_from_db(fixtures)
    else:
        # Use synthetic data
        df = generate_synthetic_botola_data(400)
        result = engine.train_from_db(df.to_dict('records'))
        result['note'] = 'Trained on synthetic data (insufficient real fixtures)'

    return jsonify({'status': 'success', 'training_result': result})


@prediction_bp.route('/history', methods=['GET'])
@jwt_required()
def prediction_history():
    user_id = get_jwt_identity()
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 20)), 50)
    offset = (page - 1) * per_page

    preds = query_all(
        """SELECT p.*, ht.name as home_team, at.name as away_team,
                  f.match_date, f.home_goals, f.away_goals
           FROM predictions p
           JOIN fixtures f ON p.fixture_id = f.id
           JOIN teams ht ON f.home_team_id = ht.id
           JOIN teams at ON f.away_team_id = at.id
           WHERE p.user_id=?
           ORDER BY p.created_at DESC LIMIT ? OFFSET ?""",
        (user_id, per_page, offset)
    )
    return jsonify({'predictions': preds, 'page': page})


@prediction_bp.route('/accuracy', methods=['GET'])
def model_accuracy():
    total = query_one(
        "SELECT COUNT(*) as cnt FROM predictions WHERE was_correct IS NOT NULL"
    ) or {'cnt': 0}
    correct = query_one(
        "SELECT COUNT(*) as cnt FROM predictions WHERE was_correct=1"
    ) or {'cnt': 0}

    acc = correct['cnt'] / max(total['cnt'], 1)
    engine = get_engine()

    return jsonify({
        'total_predictions': total['cnt'],
        'correct_predictions': correct['cnt'],
        'accuracy': round(acc, 4),
        'ml_model_accuracy': round(engine.ml.accuracy, 4),
        'poisson_fitted': engine.poisson.fitted
    })
