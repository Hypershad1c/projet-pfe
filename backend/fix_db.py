"""
fix_db.py  —  clean up duplicated seasons, teams, standings
Run once from backend folder: python fix_db.py
"""
import sqlite3

conn = sqlite3.connect('botola.db')
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA foreign_keys = OFF")

# ── 1. Fix seasons ─────────────────────────────────────────
print("Fixing seasons...")
conn.execute("DELETE FROM seasons")
conn.execute("""
    INSERT INTO seasons (id, name, start_date, end_date, is_current) VALUES
    (1, '2025-26', '2025-09-12', '2026-05-11', 1)
""")
print("  ✓ Single season 2025-26 (id=1, is_current=1)")

# ── 2. Fix teams ───────────────────────────────────────────
print("Fixing teams...")
conn.execute("DELETE FROM teams")
teams = [
    ('Wydad Athletic Club',   'WAC',  'Casablanca',  'Stade Mohammed V',         1937),
    ('Raja Club Athletic',    'RCA',  'Casablanca',  'Stade Mohammed V',         1949),
    ('AS FAR',                'FAR',  'Rabat',       'Stade Moulay Abdallah',    1958),
    ('RS Berkane',            'RSB',  'Berkane',     'Stade Municipal de Berkane',1947),
    ('Maghreb de Fès',        'MAS',  'Fès',         'Stade de Fès',             1946),
    ('FUS Rabat',             'FUS',  'Rabat',       'Stade Moulay Abdallah',    1946),
    ('Ittihad Tanger',        'IRT',  'Tanger',      'Stade Ibn Batouta',        1946),
    ('Mouloudia Oujda',       'MCO',  'Oujda',       'Stade Abdelmalek Essaadi', 1946),
    ('Hassania Agadir',       'HUSA', 'Agadir',      'Stade Al Inbiath',         1946),
    ('Difaâ El Jadidi',       'DHJ',  'El Jadida',   'Stade El Abdi',            1956),
    ('Chabab Mohammedia',     'CRC',  'Mohammedia',  'Stade Municipal',          1922),
    ('Olympic Safi',          'OCS',  'Safi',        'Stade El Massira',         1967),
    ('Kawkab Marrakech',      'KACM', 'Marrakech',   'Stade El Harti',           1947),
    ('Youssoufia Berrechid',  'YB',   'Berrechid',   'Stade Municipal',          1958),
    ('Rapide Oued Zem',       'ROZ',  'Oued Zem',    'Stade Municipal',          1960),
    ('Moghreb Tetouan',       'MAT',  'Tétouan',     'Stade Saniat Rmel',        1922),
]
conn.executemany("""
    INSERT INTO teams (name, short_name, city, stadium, founded, league)
    VALUES (?, ?, ?, ?, ?, 'Botola Pro')
""", teams)
print(f"  ✓ {len(teams)} teams inserted (ids 1-16)")

# ── 3. Clear standings + fixtures ─────────────────────────
print("Clearing standings and fixtures...")
conn.execute("DELETE FROM standings")
conn.execute("DELETE FROM fixtures")
conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('seasons','teams','standings','fixtures')")
# Reset autoincrement so teams get ids 1-16 cleanly
conn.execute("INSERT INTO sqlite_sequence (name, seq) VALUES ('teams', 16)")
conn.execute("INSERT INTO sqlite_sequence (name, seq) VALUES ('seasons', 1)")
print("  ✓ Cleared — ready for fresh scrape")

# ── 4. Add unique indexes ──────────────────────────────────
print("Adding unique indexes...")
conn.execute("DROP INDEX IF EXISTS uq_standings_season_team")
conn.execute("DROP INDEX IF EXISTS uq_fixtures_season_matchup")
conn.execute("""
    CREATE UNIQUE INDEX uq_standings_season_team
    ON standings(season_id, team_id)
""")
conn.execute("""
    CREATE UNIQUE INDEX uq_fixtures_season_matchup
    ON fixtures(season_id, home_team_id, away_team_id)
""")
print("  ✓ Unique indexes created")

conn.commit()
conn.execute("PRAGMA foreign_keys = ON")

# ── 5. Verify ──────────────────────────────────────────────
print("\n── Verification ──────────────────────────────────────")
print("Seasons:", [dict(r) for r in conn.execute("SELECT * FROM seasons")])
print("Teams count:", conn.execute("SELECT COUNT(*) FROM teams").fetchone()[0])
print("Standings count:", conn.execute("SELECT COUNT(*) FROM standings").fetchone()[0])
conn.close()
print("\n✓ DB clean. Now trigger a scrape via POST /api/admin/scrape")
