-- ============================================================
-- BOTOLA SECURE ANALYTICS - Database Schema
-- PostgreSQL / SQLite compatible
-- ============================================================

-- USERS
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'user',         -- user | admin
    is_active INTEGER DEFAULT 1,
    two_fa_secret TEXT,               -- AES-encrypted TOTP secret
    two_fa_enabled INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    last_login TEXT,
    failed_attempts INTEGER DEFAULT 0,
    locked_until TEXT
);

-- TEAMS
CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    short_name TEXT,
    city TEXT,
    stadium TEXT,
    founded INTEGER,
    logo_url TEXT,
    league TEXT DEFAULT 'Botola Pro',
    created_at TEXT DEFAULT (datetime('now'))
);

-- SEASONS
CREATE TABLE IF NOT EXISTS seasons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,               -- e.g. "2024-25"
    start_date TEXT,
    end_date TEXT,
    is_current INTEGER DEFAULT 0
);

-- FIXTURES
CREATE TABLE IF NOT EXISTS fixtures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER REFERENCES seasons(id),
    home_team_id INTEGER REFERENCES teams(id),
    away_team_id INTEGER REFERENCES teams(id),
    match_date TEXT,
    matchweek INTEGER,
    status TEXT DEFAULT 'scheduled',  -- scheduled | live | finished
    home_goals INTEGER,
    away_goals INTEGER,
    home_xg REAL,
    away_xg REAL,
    venue TEXT,
    created_at TEXT DEFAULT (datetime('now'))
);

-- STANDINGS
CREATE TABLE IF NOT EXISTS standings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER REFERENCES seasons(id),
    team_id INTEGER REFERENCES teams(id),
    played INTEGER DEFAULT 0,
    won INTEGER DEFAULT 0,
    drawn INTEGER DEFAULT 0,
    lost INTEGER DEFAULT 0,
    goals_for INTEGER DEFAULT 0,
    goals_against INTEGER DEFAULT 0,
    goal_diff INTEGER DEFAULT 0,
    points INTEGER DEFAULT 0,
    position INTEGER,
    updated_at TEXT DEFAULT (datetime('now'))
);

-- PREDICTIONS
CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fixture_id INTEGER REFERENCES fixtures(id),
    user_id INTEGER REFERENCES users(id),
    model_used TEXT,                  -- poisson | random_forest | ensemble
    home_win_prob REAL,
    draw_prob REAL,
    away_win_prob REAL,
    predicted_home_goals REAL,
    predicted_away_goals REAL,
    predicted_winner TEXT,
    confidence_score REAL,
    actual_result TEXT,               -- filled after match
    was_correct INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
);

-- SECURITY LOGS
CREATE TABLE IF NOT EXISTS security_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    event_type TEXT NOT NULL,         -- login | logout | failed_login | 2fa | password_change | suspicious
    ip_address TEXT,
    user_agent TEXT,
    details TEXT,                     -- JSON blob
    severity TEXT DEFAULT 'info',     -- info | warning | critical
    created_at TEXT DEFAULT (datetime('now'))
);

-- API RATE LIMITS
CREATE TABLE IF NOT EXISTS rate_limits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_address TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    request_count INTEGER DEFAULT 1,
    window_start TEXT DEFAULT (datetime('now')),
    UNIQUE(ip_address, endpoint, window_start)
);

-- NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    title TEXT NOT NULL,
    message TEXT,
    type TEXT DEFAULT 'info',
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_fixtures_date ON fixtures(match_date);
CREATE INDEX IF NOT EXISTS idx_fixtures_teams ON fixtures(home_team_id, away_team_id);
CREATE INDEX IF NOT EXISTS idx_security_logs_ip ON security_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_security_logs_user ON security_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_predictions_fixture ON predictions(fixture_id);

-- ============================================================
-- SEED DATA - Botola Pro Teams
-- ============================================================
INSERT OR IGNORE INTO seasons (name, start_date, end_date, is_current) VALUES
    ('2024-25', '2024-09-01', '2025-05-31', 1),
    ('2023-24', '2023-09-01', '2024-05-31', 0);

INSERT OR IGNORE INTO teams (name, short_name, city, stadium, founded) VALUES
    ('Wydad Athletic Club', 'WAC', 'Casablanca', 'Stade Mohammed V', 1937),
    ('Raja Club Athletic', 'RCA', 'Casablanca', 'Stade Mohammed V', 1949),
    ('AS FAR', 'FAR', 'Rabat', 'Stade Moulay Abdallah', 1958),
    ('RS Berkane', 'RSB', 'Berkane', 'Stade Municipal de Berkane', 1947),
    ('Maghreb de Fès', 'MAS', 'Fès', 'Stade de Fès', 1946),
    ('FUS Rabat', 'FUS', 'Rabat', 'Stade Moulay Abdallah', 1946),
    ('Ittihad Tanger', 'IRT', 'Tanger', 'Stade Ibn Batouta', 1946),
    ('Mouloudia Oujda', 'MCO', 'Oujda', 'Stade Abdelmalek Essaadi', 1946),
    ('Hassania Agadir', 'HUSA', 'Agadir', 'Stade Al Inbiath', 1946),
    ('Difaâ El Jadidi', 'DHJ', 'El Jadida', 'Stade El Abdi', 1956),
    ('Chabab Mohammedia', 'RCOZ', 'Mohammedia', 'Stade Municipal', 1922),
    ('Olympic Safi', 'OCS', 'Safi', 'Stade El Massira', 1967),
    ('Kawkab Marrakech', 'KACM', 'Marrakech', 'Stade El Harti', 1947),
    ('Youssoufia Berrechid', 'YB', 'Berrechid', 'Stade Municipal', 1958),
    ('Rapide Oued Zem', 'ROZ', 'Oued Zem', 'Stade Municipal', 1960),
    ('Moghreb Tetouan', 'MAT', 'Tétouan', 'Stade Saniat Rmel', 1922);