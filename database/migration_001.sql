-- migration_001_unique_constraints.sql
-- Run once to add constraints needed for ON CONFLICT upserts

-- Standings: one row per team per season
CREATE UNIQUE INDEX IF NOT EXISTS uq_standings_season_team
    ON standings(season_id, team_id);

-- Fixtures: one fixture per matchup per season
CREATE UNIQUE INDEX IF NOT EXISTS uq_fixtures_season_matchup
    ON fixtures(season_id, home_team_id, away_team_id);

-- Fix season seed: update 2024-25 to not be current, ensure 2025-26 is current
UPDATE seasons SET is_current = 0 WHERE name = '2024-25';
INSERT OR IGNORE INTO seasons (name, start_date, end_date, is_current)
    VALUES ('2025-26', '2025-09-12', '2026-05-11', 1);
