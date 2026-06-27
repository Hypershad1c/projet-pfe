"""Fixture Routes"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from database import query_one, query_all

fixture_bp = Blueprint('fixtures', __name__)

@fixture_bp.route('/', methods=['GET'])
def get_fixtures():
    status = request.args.get('status', 'all')
    limit = min(int(request.args.get('limit', 20)), 100)
    page = int(request.args.get('page', 1))
    offset = (page - 1) * limit

    base = """
        SELECT f.id, f.match_date, f.matchweek, f.status,
               f.home_goals, f.away_goals,
               ht.id as home_id, ht.name as home_team, ht.short_name as home_short,
               at.id as away_id, at.name as away_team, at.short_name as away_short
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
    """
    if status != 'all':
        sql = base + f" WHERE f.status=? ORDER BY f.match_date DESC LIMIT ? OFFSET ?"
        rows = query_all(sql, (status, limit, offset))
    else:
        sql = base + " ORDER BY f.match_date DESC LIMIT ? OFFSET ?"
        rows = query_all(sql, (limit, offset))

    return jsonify({'fixtures': rows, 'page': page})


@fixture_bp.route('/<int:fixture_id>', methods=['GET'])
def get_fixture(fixture_id):
    fixture = query_one("""
        SELECT f.*, ht.name as home_team, ht.short_name as home_short,
               at.name as away_team, at.short_name as away_short
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
        WHERE f.id=?
    """, (fixture_id,))
    if not fixture:
        return jsonify({'error': 'Fixture not found'}), 404

    predictions = query_all(
        "SELECT * FROM predictions WHERE fixture_id=? ORDER BY created_at DESC LIMIT 5",
        (fixture_id,)
    )
    return jsonify({'fixture': fixture, 'predictions': predictions})


@fixture_bp.route('/upcoming', methods=['GET'])
def upcoming():
    rows = query_all("""
        SELECT f.id, f.match_date, f.matchweek,
               ht.id as home_id, ht.name as home_team,
               at.id as away_id, at.name as away_team
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
        WHERE f.status='scheduled'
        ORDER BY f.match_date ASC LIMIT 10
    """)
    return jsonify({'fixtures': rows})
