"""
Team Routes
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from database import query_one, query_all

team_bp = Blueprint('teams', __name__)


@team_bp.route('/', methods=['GET'])
def get_teams():
    teams = query_all("""
        SELECT t.*, s.position, s.played, s.won, s.drawn, s.lost,
               s.goals_for, s.goals_against, s.goal_diff, s.points
        FROM teams t
        LEFT JOIN standings s ON t.id = s.team_id
        LEFT JOIN seasons se ON s.season_id = se.id AND se.is_current=1
        WHERE t.league='Botola Pro'
        ORDER BY COALESCE(s.position, 99)
    """)
    return jsonify({'teams': teams})


@team_bp.route('/<int:team_id>', methods=['GET'])
def get_team(team_id):
    team = query_one("SELECT * FROM teams WHERE id=?", (team_id,))
    if not team:
        return jsonify({'error': 'Team not found'}), 404

    # Standing
    standing = query_one("""
        SELECT s.* FROM standings s
        JOIN seasons se ON s.season_id = se.id AND se.is_current=1
        WHERE s.team_id=?
    """, (team_id,))

    # Last 10 results
    recent = query_all("""
        SELECT f.*, ht.name as home_name, at.name as away_name
        FROM fixtures f
        JOIN teams ht ON f.home_team_id = ht.id
        JOIN teams at ON f.away_team_id = at.id
        WHERE f.status='finished'
          AND (f.home_team_id=? OR f.away_team_id=?)
        ORDER BY f.match_date DESC LIMIT 10
    """, (team_id, team_id))

    # Home vs Away stats
    home_stats = query_one("""
        SELECT COUNT(*) as played,
               SUM(CASE WHEN home_goals > away_goals THEN 1 ELSE 0 END) as won,
               SUM(home_goals) as gf, SUM(away_goals) as ga
        FROM fixtures
        WHERE home_team_id=? AND status='finished'
    """, (team_id,)) or {}

    away_stats = query_one("""
        SELECT COUNT(*) as played,
               SUM(CASE WHEN away_goals > home_goals THEN 1 ELSE 0 END) as won,
               SUM(away_goals) as gf, SUM(home_goals) as ga
        FROM fixtures
        WHERE away_team_id=? AND status='finished'
    """, (team_id,)) or {}

    return jsonify({
        'team': team,
        'standing': standing,
        'recent_results': recent,
        'home_stats': home_stats,
        'away_stats': away_stats
    })


@team_bp.route('/standings', methods=['GET'])
def get_standings():
    standings = query_all("""
        SELECT t.name, t.short_name, t.logo_url,
               s.position, s.played, s.won, s.drawn, s.lost,
               s.goals_for, s.goals_against, s.goal_diff, s.points
        FROM standings s
        JOIN teams t ON s.team_id = t.id
        JOIN seasons se ON s.season_id = se.id AND se.is_current=1
        ORDER BY s.position
    """)
    return jsonify({'standings': standings})
