#!/usr/bin/env python3
"""
Botola Secure Analytics - ML Training Script
Run: python train_models.py [--matches 400] [--output ./ml/saved_models]
"""

import os
import sys
import argparse
import logging
import pickle

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

sys.path.insert(0, os.path.dirname(__file__))

from ml.prediction_engine import (
    PoissonModel, MLPredictionModel,
    generate_synthetic_botola_data, MODEL_PATH
)


def main():
    parser = argparse.ArgumentParser(description='Train Botola Secure Analytics ML models')
    parser.add_argument('--matches', type=int, default=400, help='Number of matches for synthetic data')
    parser.add_argument('--output', type=str, default=MODEL_PATH, help='Output directory for models')
    parser.add_argument('--use-db', action='store_true', help='Use database fixtures instead of synthetic data')
    args = parser.parse_args()

    os.makedirs(args.output, exist_ok=True)

    logger.info("=" * 60)
    logger.info("BOTOLA SECURE ANALYTICS — ML Training Pipeline")
    logger.info("=" * 60)

    # ── 1. Load data ──────────────────────────────────────────
    if args.use_db:
        logger.info("Loading data from database...")
        from database import query_all
        fixtures = query_all("""
            SELECT f.*, ht.name as home_team, at.name as away_team
            FROM fixtures f
            JOIN teams ht ON f.home_team_id = ht.id
            JOIN teams at ON f.away_team_id = at.id
            WHERE f.status='finished' AND f.home_goals IS NOT NULL
        """)
        import pandas as pd
        df = pd.DataFrame(fixtures)
        logger.info(f"Loaded {len(df)} real fixtures from DB")
    else:
        logger.info(f"Generating {args.matches} synthetic Botola Pro matches...")
        df = generate_synthetic_botola_data(args.matches)
        logger.info(f"Generated {len(df)} synthetic matches")

    # ── 2. Data cleaning ──────────────────────────────────────
    df = df.dropna(subset=['home_goals', 'away_goals', 'home_team', 'away_team'])
    df['home_goals'] = df['home_goals'].astype(int)
    df['away_goals'] = df['away_goals'].astype(int)
    logger.info(f"Clean dataset: {len(df)} matches, {df['home_team'].nunique()} unique teams")

    # ── 3. Train Poisson model ────────────────────────────────
    logger.info("\n--- Training Poisson (Dixon-Coles) model ---")
    poisson = PoissonModel()
    poisson.fit(df)
    logger.info(f"Poisson fitted: {len(poisson.teams)} teams")
    logger.info(f"Home advantage: {poisson.params['home_adv']:.4f}")
    logger.info(f"Rho correction: {poisson.params['rho']:.4f}")

    # Top 5 attack/defense
    attack_sorted = sorted(poisson.params['attack'].items(), key=lambda x: x[1], reverse=True)
    logger.info("\nTop 5 Attack strength:")
    for team, val in attack_sorted[:5]:
        logger.info(f"  {team:25s} {val:+.4f}")

    defense_sorted = sorted(poisson.params['defense'].items(), key=lambda x: x[1])
    logger.info("\nTop 5 Defense (lower = better):")
    for team, val in defense_sorted[:5]:
        logger.info(f"  {team:25s} {val:+.4f}")

    # Save Poisson
    poisson_path = os.path.join(args.output, 'poisson_model.pkl')
    with open(poisson_path, 'wb') as f:
        pickle.dump(poisson, f)
    logger.info(f"\nPoisson model saved to {poisson_path}")

    # ── 4. Feature engineering for ML ────────────────────────
    logger.info("\n--- Feature Engineering ---")
    def result_label(row):
        if row['home_goals'] > row['away_goals']: return 'H'
        if row['home_goals'] < row['away_goals']: return 'A'
        return 'D'
    labels = df.apply(result_label, axis=1).tolist()

    label_dist = {l: labels.count(l) for l in ['H', 'D', 'A']}
    logger.info(f"Label distribution: H={label_dist['H']} ({label_dist['H']/len(labels):.1%}), "
                f"D={label_dist['D']} ({label_dist['D']/len(labels):.1%}), "
                f"A={label_dist['A']} ({label_dist['A']/len(labels):.1%})")

    # ── 5. Train ML model ────────────────────────────────────
    logger.info("\n--- Training ML Ensemble (RF + LR + GB) ---")
    ml = MLPredictionModel()
    accuracy = ml.fit(df, labels)
    logger.info(f"ML model cross-val accuracy: {accuracy:.4f} ({accuracy*100:.1f}%)")
    logger.info(f"Features used: {len(ml.feature_names)}")

    # Feature importance
    if ml.rf.feature_importances_ is not None:
        import numpy as np
        importances = ml.rf.feature_importances_
        top_idx = np.argsort(importances)[::-1][:5]
        logger.info("\nTop 5 feature importances (Random Forest):")
        for idx in top_idx:
            logger.info(f"  {ml.feature_names[idx]:35s} {importances[idx]:.4f}")

    # Save ML model
    ml_path = os.path.join(args.output, 'ml_model.pkl')
    with open(ml_path, 'wb') as f:
        pickle.dump(ml, f)
    logger.info(f"\nML model saved to {ml_path}")

    # ── 6. Evaluation: sample predictions ────────────────────
    logger.info("\n--- Sample Predictions ---")
    test_pairs = [
        ('Wydad AC', 'Raja CA'),
        ('AS FAR', 'RS Berkane'),
        ('Raja CA', 'Maghreb Fes'),
    ]

    for home, away in test_pairs:
        try:
            pred = poisson.predict(home, away)
            logger.info(
                f"{home:20s} vs {away:20s} | "
                f"H:{pred['home_win_prob']:.2%} D:{pred['draw_prob']:.2%} A:{pred['away_win_prob']:.2%} | "
                f"Score: {pred['most_likely_score']['home']}-{pred['most_likely_score']['away']}"
            )
        except Exception as e:
            logger.warning(f"Prediction failed for {home} vs {away}: {e}")

    # ── 7. Summary ───────────────────────────────────────────
    logger.info("\n" + "=" * 60)
    logger.info("TRAINING COMPLETE")
    logger.info("=" * 60)
    logger.info(f"  Matches used    : {len(df)}")
    logger.info(f"  Teams           : {len(poisson.teams)}")
    logger.info(f"  Poisson fitted  : ✓")
    logger.info(f"  ML accuracy     : {accuracy*100:.1f}%")
    logger.info(f"  Models saved to : {args.output}")
    logger.info("=" * 60)


if __name__ == '__main__':
    main()
