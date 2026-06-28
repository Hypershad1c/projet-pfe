"""
ML Prediction Engine
- Poisson Distribution Model (Dixon-Coles variant)
- Random Forest Classifier
- Ensemble scoring with confidence meter
"""

import os
import json
import logging
import pickle
from typing import Dict, Tuple, Optional, List
from datetime import datetime

import numpy as np
import pandas as pd
from scipy.stats import poisson
from scipy.optimize import minimize
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import cross_val_score
from sklearn.metrics import accuracy_score

logger = logging.getLogger(__name__)
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'saved_models')
os.makedirs(MODEL_PATH, exist_ok=True)


def calculate_confidence(probs: list) -> float:
    """
    Calcule un score de confiance lisible (0.0 à 1.0) à partir
    d'une liste de probabilités [home, draw, away].

    Combine :
    1. La marge entre le 1er et le 2e choix
    2. La distance par rapport à l'équiprobabilité (33/33/33)

    Évite l'effet "confiance proche de 0%" qui semble être un bug
    quand les probabilités sont serrées (ex: 38/37/24).
    """
    sorted_probs = sorted(probs, reverse=True)
    top = sorted_probs[0]
    second = sorted_probs[1]

    margin = top - second
    uniform_distance = max(0.0, (top - 1/3) / (1 - 1/3))

    raw_confidence = 0.6 * (margin / 0.5) + 0.4 * uniform_distance
    confidence = min(max(raw_confidence, 0.0), 1.0)
    return round(confidence, 4)


# ═══════════════════════════════════════════════════════════
# POISSON MODEL
# ═══════════════════════════════════════════════════════════

class PoissonModel:
    """
    Dixon-Coles Poisson model for football score prediction
    Estimates attack/defense/home advantage parameters per team
    """

    def __init__(self):
        self.params = {}
        self.teams = []
        self.fitted = False

    def _rho_correction(self, x, y, lam, mu, rho):
        """Low-score correlation correction"""
        if x == 0 and y == 0:
            return 1 - lam * mu * rho
        elif x == 0 and y == 1:
            return 1 + lam * rho
        elif x == 1 and y == 0:
            return 1 + mu * rho
        elif x == 1 and y == 1:
            return 1 - rho
        return 1.0

    def _log_likelihood(self, params, df, teams):
        n_teams = len(teams)
        team_idx = {t: i for i, t in enumerate(teams)}

        attack  = params[:n_teams]
        defense = params[n_teams:2*n_teams]
        home_adv = params[2*n_teams]
        rho     = params[2*n_teams + 1]

        total_ll = 0
        for _, row in df.iterrows():
            hi = team_idx[row['home_team']]
            ai = team_idx[row['away_team']]
            hg = row['home_goals']
            ag = row['away_goals']

            lam = np.exp(attack[hi] - defense[ai] + home_adv)
            mu  = np.exp(attack[ai] - defense[hi])

            correction = self._rho_correction(hg, ag, lam, mu, rho)
            if correction <= 0:
                correction = 1e-10

            ll = (np.log(poisson.pmf(hg, lam)) +
                  np.log(poisson.pmf(ag, mu))  +
                  np.log(correction))
            total_ll += ll

        return -total_ll  # minimize negative log-likelihood

    def fit(self, df: pd.DataFrame):
        """df needs: home_team, away_team, home_goals, away_goals"""
        self.teams = sorted(list(set(df['home_team'].tolist() + df['away_team'].tolist())))
        n = len(self.teams)

        # Initial params: attack=0.2, defense=-0.2, home=0.3, rho=-0.1
        x0 = np.array([0.2]*n + [-0.2]*n + [0.3, -0.1])

        bounds = ([(None, None)]*n + [(None, None)]*n + [(None, None), (-0.99, 0.99)])

        result = minimize(
            self._log_likelihood,
            x0, args=(df, self.teams),
            method='L-BFGS-B',
            bounds=bounds,
            options={'maxiter': 200}
        )

        n_teams = len(self.teams)
        self.params = {
            'attack':   dict(zip(self.teams, result.x[:n_teams])),
            'defense':  dict(zip(self.teams, result.x[n_teams:2*n_teams])),
            'home_adv': result.x[2*n_teams],
            'rho':      result.x[2*n_teams + 1]
        }
        self.fitted = True
        logger.info(f"Poisson model fitted on {len(df)} matches, {n} teams")

    def predict_score_matrix(self, home: str, away: str, max_goals: int = 8) -> np.ndarray:
        """Returns probability matrix score[home_goals][away_goals]"""
        if not self.fitted:
            raise RuntimeError("Model not fitted")

        def get_param(d, team, default):
            return d.get(team, default)

        lam = np.exp(
            get_param(self.params['attack'], home, 0) -
            get_param(self.params['defense'], away, 0) +
            self.params['home_adv']
        )
        mu = np.exp(
            get_param(self.params['attack'], away, 0) -
            get_param(self.params['defense'], home, 0)
        )

        matrix = np.outer(
            poisson.pmf(range(max_goals), lam),
            poisson.pmf(range(max_goals), mu)
        )

        # Apply rho correction for scores (0,0),(0,1),(1,0),(1,1)
        rho = self.params['rho']
        for hg in range(min(2, max_goals)):
            for ag in range(min(2, max_goals)):
                matrix[hg][ag] *= self._rho_correction(hg, ag, lam, mu, rho)

        return matrix / matrix.sum()  # normalize

    def predict(self, home: str, away: str) -> Dict:
        matrix = self.predict_score_matrix(home, away)

        home_win_prob = float(np.sum(np.tril(matrix, -1)))
        draw_prob     = float(np.sum(np.diag(matrix)))
        away_win_prob = float(np.sum(np.triu(matrix, 1)))

        # Most likely score
        idx = np.unravel_index(matrix.argmax(), matrix.shape)
        most_likely_score = {'home': int(idx[0]), 'away': int(idx[1])}

        # Expected goals
        g = np.arange(matrix.shape[0])
        exp_home = float(np.sum(matrix.sum(axis=1) * g))
        exp_away = float(np.sum(matrix.sum(axis=0) * g))

        return {
            'home_win_prob': round(home_win_prob, 4),
            'draw_prob':     round(draw_prob, 4),
            'away_win_prob': round(away_win_prob, 4),
            'most_likely_score': most_likely_score,
            'expected_home_goals': round(exp_home, 2),
            'expected_away_goals': round(exp_away, 2),
            'score_matrix': matrix[:6, :6].tolist()
        }

    # ──────────────────────────────────────────────────────
    # FIX: persistence so the trained Poisson model survives
    # a Flask/Gunicorn restart, exactly like MLPredictionModel
    # ──────────────────────────────────────────────────────
    def save(self):
        with open(os.path.join(MODEL_PATH, 'poisson_model.pkl'), 'wb') as f:
            pickle.dump(self, f)

    @classmethod
    def load(cls):
        path = os.path.join(MODEL_PATH, 'poisson_model.pkl')
        if os.path.exists(path):
            with open(path, 'rb') as f:
                return pickle.load(f)
        return cls()


# ═══════════════════════════════════════════════════════════
# ML CLASSIFIER MODEL
# ═══════════════════════════════════════════════════════════

class MLPredictionModel:
    """
    Random Forest + Logistic Regression ensemble
    Features: form, goal stats, H2H, position, home advantage
    Output: H/D/A probabilities + confidence
    """

    def __init__(self):
        self.rf = RandomForestClassifier(
            n_estimators=200,
            max_depth=8,
            min_samples_split=5,
            random_state=42,
            class_weight='balanced'
        )
        self.lr = LogisticRegression(
            multi_class='multinomial',
            max_iter=1000,
            C=1.0,
            random_state=42
        )
        self.gb = GradientBoostingClassifier(
            n_estimators=100,
            learning_rate=0.1,
            max_depth=4,
            random_state=42
        )
        self.scaler = StandardScaler()
        self.fitted = False
        self.accuracy = 0.0
        self.feature_names = []

    def _build_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Engineer features from raw match data"""
        features = []

        for _, row in df.iterrows():
            feat = {
                # Form (last 5 matches encoded as points per match)
                'home_form':        row.get('home_form', 1.2),
                'away_form':        row.get('away_form', 1.2),
                'home_form_diff':   row.get('home_form', 1.2) - row.get('away_form', 1.2),

                # Goals
                'home_goals_scored_avg':    row.get('home_goals_scored_avg', 1.2),
                'home_goals_conceded_avg':  row.get('home_goals_conceded_avg', 1.1),
                'away_goals_scored_avg':    row.get('away_goals_scored_avg', 1.0),
                'away_goals_conceded_avg':  row.get('away_goals_conceded_avg', 1.2),
                'home_attack_strength':     row.get('home_goals_scored_avg', 1.2) /
                                            max(row.get('away_goals_conceded_avg', 1.2), 0.1),
                'away_attack_strength':     row.get('away_goals_scored_avg', 1.0) /
                                            max(row.get('home_goals_conceded_avg', 1.1), 0.1),

                # Standings
                'home_position':    row.get('home_position', 8),
                'away_position':    row.get('away_position', 8),
                'position_diff':    row.get('away_position', 8) - row.get('home_position', 8),

                # Win rates
                'home_win_rate':    row.get('home_win_rate', 0.4),
                'away_win_rate':    row.get('away_win_rate', 0.3),
                'home_home_win_rate': row.get('home_home_win_rate', 0.5),
                'away_away_win_rate': row.get('away_away_win_rate', 0.25),

                # H2H
                'h2h_home_wins':    row.get('h2h_home_wins', 0.4),
                'h2h_draws':        row.get('h2h_draws', 0.3),
                'h2h_away_wins':    row.get('h2h_away_wins', 0.3),
                'h2h_home_goals_avg': row.get('h2h_home_goals_avg', 1.2),
                'h2h_away_goals_avg': row.get('h2h_away_goals_avg', 1.0),

                # Home advantage
                'home_advantage':   1.0,  # always 1 for home team
            }
            features.append(feat)

        return pd.DataFrame(features)

    def fit(self, df: pd.DataFrame, labels: List[str]):
        """
        df: features DataFrame
        labels: list of 'H', 'D', 'A'
        """
        X = self._build_features(df)
        self.feature_names = X.columns.tolist()
        X_scaled = self.scaler.fit_transform(X)

        label_map = {'H': 0, 'D': 1, 'A': 2}
        y = np.array([label_map.get(l, 1) for l in labels])

        self.rf.fit(X_scaled, y)
        self.lr.fit(X_scaled, y)
        self.gb.fit(X_scaled, y)

        # Ensemble cross-val
        scores = cross_val_score(self.rf, X_scaled, y, cv=5, scoring='accuracy')
        self.accuracy = float(scores.mean())
        self.fitted = True

        logger.info(f"ML model fitted - RF CV accuracy: {self.accuracy:.3f}")
        return self.accuracy

    def predict(self, match_features: Dict) -> Dict:
        """Predict single match"""
        if not self.fitted:
            raise RuntimeError("Model not fitted")

        X = self._build_features(pd.DataFrame([match_features]))
        X_scaled = self.scaler.transform(X)

        # Ensemble probabilities
        rf_probs = self.rf.predict_proba(X_scaled)[0]
        lr_probs = self.lr.predict_proba(X_scaled)[0]
        gb_probs = self.gb.predict_proba(X_scaled)[0]

        # Weighted average (RF more weight)
        ensemble = 0.5 * rf_probs + 0.25 * lr_probs + 0.25 * gb_probs

        home_win_prob = float(ensemble[0])
        draw_prob     = float(ensemble[1])
        away_win_prob = float(ensemble[2])

        predicted_idx = int(np.argmax(ensemble))
        outcomes = {0: 'home', 1: 'draw', 2: 'away'}
        predicted_winner = outcomes[predicted_idx]

        # Confidence: recalibrated formula (margin + distance from uniform)
        confidence_score = calculate_confidence(list(ensemble))

        # Feature importances
        feature_importance = dict(zip(
            self.feature_names,
            self.rf.feature_importances_.tolist()
        ))

        return {
            'home_win_prob': round(home_win_prob, 4),
            'draw_prob':     round(draw_prob, 4),
            'away_win_prob': round(away_win_prob, 4),
            'predicted_winner': predicted_winner,
            'confidence_score': confidence_score,
            'feature_importance': feature_importance,
            'model_accuracy': round(self.accuracy, 4)
        }

    def save(self):
        with open(os.path.join(MODEL_PATH, 'ml_model.pkl'), 'wb') as f:
            pickle.dump(self, f)

    @classmethod
    def load(cls):
        path = os.path.join(MODEL_PATH, 'ml_model.pkl')
        if os.path.exists(path):
            with open(path, 'rb') as f:
                return pickle.load(f)
        return cls()


# ═══════════════════════════════════════════════════════════
# ENSEMBLE PREDICTION ENGINE
# ═══════════════════════════════════════════════════════════

class PredictionEngine:
    """
    Combines Poisson and ML models with configurable weights
    """

    def __init__(self):
        # FIX: load Poisson from disk instead of always starting fresh
        self.poisson = PoissonModel.load()
        self.ml = MLPredictionModel.load()
        self._poisson_weight = 0.4
        self._ml_weight = 0.6

    def predict_match(self, home_team: str, away_team: str,
                       match_features: Dict) -> Dict:
        """Full prediction combining both models"""
        result = {
            'home_team': home_team,
            'away_team': away_team,
            'timestamp': datetime.utcnow().isoformat()
        }

        # Poisson prediction
        try:
            poisson_pred = self.poisson.predict(home_team, away_team)
            result['poisson'] = poisson_pred
            has_poisson = True
        except Exception as e:
            logger.warning(f"Poisson prediction failed: {e}")
            has_poisson = False

        # ML prediction
        try:
            ml_pred = self.ml.predict(match_features)
            result['ml'] = ml_pred
            has_ml = True
        except Exception as e:
            logger.warning(f"ML prediction failed: {e}")
            has_ml = False

        # Ensemble
        if has_poisson and has_ml:
            pw, mw = self._poisson_weight, self._ml_weight
            h = pw * poisson_pred['home_win_prob'] + mw * ml_pred['home_win_prob']
            d = pw * poisson_pred['draw_prob']     + mw * ml_pred['draw_prob']
            a = pw * poisson_pred['away_win_prob'] + mw * ml_pred['away_win_prob']
        elif has_poisson:
            h = poisson_pred['home_win_prob']
            d = poisson_pred['draw_prob']
            a = poisson_pred['away_win_prob']
        elif has_ml:
            h = ml_pred['home_win_prob']
            d = ml_pred['draw_prob']
            a = ml_pred['away_win_prob']
        else:
            h, d, a = 0.45, 0.28, 0.27  # fallback league averages

        # Normalize
        total = h + d + a
        h, d, a = h/total, d/total, a/total

        winner = 'home' if h >= d and h >= a else ('draw' if d >= a else 'away')
        confidence_score = calculate_confidence([h, d, a])

        result['ensemble'] = {
            'home_win_prob': round(h, 4),
            'draw_prob':     round(d, 4),
            'away_win_prob': round(a, 4),
            'predicted_winner': winner,
            'confidence_score': confidence_score,
        }

        if has_poisson:
            result['predicted_home_goals'] = poisson_pred['expected_home_goals']
            result['predicted_away_goals'] = poisson_pred['expected_away_goals']
            result['most_likely_score'] = poisson_pred['most_likely_score']

        return result

    def train_from_db(self, db_fixtures: List[Dict]) -> Dict:
        """Train both models from database fixtures"""
        if len(db_fixtures) < 20:
            return {'error': 'Need at least 20 historical matches to train'}

        df = pd.DataFrame(db_fixtures)
        df = df.dropna(subset=['home_goals', 'away_goals'])

        # Train Poisson
        try:
            self.poisson.fit(df)
            self.poisson.save()   # FIX: persist Poisson model to disk
        except Exception as e:
            logger.error(f"Poisson training failed: {e}")

        # Build ML labels
        def result_label(row):
            if row['home_goals'] > row['away_goals']: return 'H'
            if row['home_goals'] < row['away_goals']: return 'A'
            return 'D'

        labels = df.apply(result_label, axis=1).tolist()

        # Train ML (use whatever feature columns exist)
        try:
            acc = self.ml.fit(df, labels)
            self.ml.save()
        except Exception as e:
            logger.error(f"ML training failed: {e}")
            acc = 0.0

        return {
            'matches_trained': len(df),
            'teams': len(self.poisson.teams),
            'ml_accuracy': round(acc, 4),
            'poisson_fitted': self.poisson.fitted
        }


# Singleton
_engine = None

def get_engine() -> PredictionEngine:
    global _engine
    if _engine is None:
        _engine = PredictionEngine()
    return _engine


# ─── Convenience: Generate synthetic training data ─────────
def generate_synthetic_botola_data(n_matches: int = 300) -> pd.DataFrame:
    """
    Generate realistic synthetic Botola Pro data for demo/testing
    when real scraping is unavailable
    """
    np.random.seed(42)
    
    teams = [
        'Wydad AC', 'Raja CA', 'AS FAR', 'RS Berkane', 'Maghreb Fes',
        'FUS Rabat', 'Ittihad Tanger', 'Mouloudia Oujda',
        'Hassania Agadir', 'Difaâ El Jadidi', 'Chabab Mohammedia',
        'Olympic Safi', 'Kawkab Marrakech', 'Youssoufia Berrechid'
    ]

    # Attack strength per team (relative)
    attack_str = {
        'Wydad AC': 1.6, 'Raja CA': 1.5, 'AS FAR': 1.3, 'RS Berkane': 1.3,
        'Maghreb Fes': 1.1, 'FUS Rabat': 1.0, 'Ittihad Tanger': 0.9,
        'Mouloudia Oujda': 0.9, 'Hassania Agadir': 0.8, 'Difaâ El Jadidi': 0.8,
        'Chabab Mohammedia': 0.75, 'Olympic Safi': 0.7, 'Kawkab Marrakech': 0.7,
        'Youssoufia Berrechid': 0.6
    }
    defense_str = {t: 1.1 - 0.05*i for i, t in enumerate(teams)}

    matches = []
    home_advantage = 0.3

    for _ in range(n_matches):
        home = np.random.choice(teams)
        away = np.random.choice([t for t in teams if t != home])

        lam = np.exp(np.log(attack_str[home]) - np.log(defense_str[away]) + home_advantage)
        mu  = np.exp(np.log(attack_str[away]) - np.log(defense_str[home]))

        hg = np.random.poisson(max(lam, 0.3))
        ag = np.random.poisson(max(mu, 0.3))

        matches.append({
            'home_team': home,
            'away_team': away,
            'home_goals': hg,
            'away_goals': ag,
            'home_form': np.random.uniform(0.5, 2.5),
            'away_form': np.random.uniform(0.5, 2.5),
            'home_goals_scored_avg': attack_str[home] + np.random.normal(0, 0.1),
            'home_goals_conceded_avg': defense_str[home] + np.random.normal(0, 0.1),
            'away_goals_scored_avg': attack_str[away] + np.random.normal(0, 0.1),
            'away_goals_conceded_avg': defense_str[away] + np.random.normal(0, 0.1),
            'home_position': teams.index(home) + 1,
            'away_position': teams.index(away) + 1,
            'home_win_rate': 0.4 + np.random.uniform(-0.1, 0.2),
            'away_win_rate': 0.3 + np.random.uniform(-0.1, 0.2),
            'home_home_win_rate': 0.5 + np.random.uniform(-0.1, 0.2),
            'away_away_win_rate': 0.25 + np.random.uniform(-0.1, 0.2),
            'h2h_home_wins': np.random.uniform(0.2, 0.6),
            'h2h_draws': np.random.uniform(0.1, 0.35),
            'h2h_away_wins': np.random.uniform(0.1, 0.5),
            'h2h_home_goals_avg': np.random.uniform(0.8, 1.8),
            'h2h_away_goals_avg': np.random.uniform(0.6, 1.4),
        })

    return pd.DataFrame(matches)