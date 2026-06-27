"""
fix_botola_2526.py
Wipes and rebuilds teams + standings with exact 2025/2026 Botola Pro data from Flashscore.
Run from backend folder: python fix_botola_2526.py
"""
import sqlite3

conn = sqlite3.connect('botola.db')
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA foreign_keys = OFF")

# ── Exact standings from Flashscore 2025/2026 ─────────────
# (rank, name, short, city, played, won, drawn, lost, gf, ga, gd, points)
STANDINGS = [
    (1,  "Maghreb de Fès",       "MAS",  "Fès",          18, 10, 8, 0, 28,  8,  20, 38),
    (2,  "AS FAR",               "FAR",  "Rabat",         18,  9, 9, 0, 27,  8,  19, 36),
    (3,  "Raja Casablanca",      "RCA",  "Casablanca",    18, 10, 6, 2, 23,  7,  16, 36),
    (4,  "Wydad AC",             "WAC",  "Casablanca",    18,  9, 4, 5, 27, 16,  11, 31),
    (5,  "RS Berkane",           "RSB",  "Berkane",       18,  8, 7, 3, 26, 17,   9, 31),
    (6,  "COD Meknès",           "COD",  "Meknès",        18,  7, 6, 5, 12, 13,  -1, 27),
    (7,  "Difaâ El Jadidi",      "DHJ",  "El Jadida",     18,  7, 6, 5, 15, 17,  -2, 27),
    (8,  "FUS Rabat",            "FUS",  "Rabat",         18,  7, 3, 8, 22, 24,  -2, 24),
    (9,  "Kawkab Marrakech",     "KACM", "Marrakech",     18,  5, 8, 5, 16, 14,   2, 23),
    (10, "Renaissance Zemamra",  "RZE",  "Zemamra",       18,  5, 4, 9, 16, 24,  -8, 19),
    (11, "Hassania Agadir",      "HUSA", "Agadir",        18,  5, 4, 9, 15, 25, -10, 19),
    (12, "Ittihad Tanger",       "IRT",  "Tanger",        18,  3, 9, 6, 14, 21,  -7, 18),
    (13, "Dcheira",              "DCH",  "Dcheira",       18,  4, 4,10, 16, 28, -12, 16),
    (14, "Union Touarga",        "UTO",  "Rabat",         18,  1,10, 7, 17, 27, -10, 13),
    (15, "Yacoub El Mansour",    "YEM",  "Rabat",         18,  2, 6,10, 18, 29, -11, 12),
    (16, "Olympique de Safi",    "OCS",  "Safi",          18,  2, 6,10, 15, 29, -14, 12),
]

print("── Step 1: Reset teams ──────────────────────────────")
conn.execute("DELETE FROM standings")
conn.execute("DELETE FROM fixtures")
conn.execute("DELETE FROM teams")
conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('teams','standings','fixtures')")

for rank, name, short, city, *_ in STANDINGS:
    conn.execute(
        "INSERT INTO teams (name, short_name, city, league) VALUES (?, ?, ?, 'Botola Pro')",
        (name, short, city)
    )
print(f"  ✓ Inserted {len(STANDINGS)} teams")

print("── Step 2: Reset season ────────────────────────────")
conn.execute("DELETE FROM seasons")
conn.execute("DELETE FROM sqlite_sequence WHERE name='seasons'")
conn.execute("""
    INSERT INTO seasons (id, name, start_date, end_date, is_current)
    VALUES (1, '2025-26', '2025-09-12', '2026-05-11', 1)
""")
print("  ✓ Season 2025-26 (id=1)")

print("── Step 3: Insert standings ─────────────────────────")
for rank, name, short, city, played, won, drawn, lost, gf, ga, gd, pts in STANDINGS:
    team = conn.execute("SELECT id FROM teams WHERE name=?", (name,)).fetchone()
    conn.execute("""
        INSERT INTO standings
            (season_id, team_id, position, played, won, drawn, lost,
             goals_for, goals_against, goal_diff, points, updated_at)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    """, (team["id"], rank, played, won, drawn, lost, gf, ga, gd, pts))
print(f"  ✓ Inserted {len(STANDINGS)} standing rows")

print("── Step 4: Unique indexes ───────────────────────────")
conn.execute("DROP INDEX IF EXISTS uq_standings_season_team")
conn.execute("DROP INDEX IF EXISTS uq_fixtures_season_matchup")
conn.execute("CREATE UNIQUE INDEX uq_standings_season_team ON standings(season_id, team_id)")
conn.execute("CREATE UNIQUE INDEX uq_fixtures_season_matchup ON fixtures(season_id, home_team_id, away_team_id)")
print("  ✓ Indexes created")

conn.commit()
conn.execute("PRAGMA foreign_keys = ON")

print("\n── Verification ─────────────────────────────────────")
rows = conn.execute("""
    SELECT s.position, t.name, t.short_name, s.played, s.won, s.drawn, s.lost,
           s.goals_for, s.goals_against, s.goal_diff, s.points
    FROM standings s JOIN teams t ON s.team_id=t.id
    WHERE s.season_id=1 ORDER BY s.position
""").fetchall()
print(f"{'#':>3}  {'Team':<25} {'P':>3} {'W':>3} {'D':>3} {'L':>3} {'GF':>3} {'GA':>3} {'GD':>4} {'Pts':>4}")
print("─" * 65)
for r in rows:
    print(f"{r['position']:>3}. {r['name']:<25}{r['played']:>3} {r['won']:>3} {r['drawn']:>3}"
          f" {r['lost']:>3} {r['goals_for']:>3} {r['goals_against']:>3}"
          f" {r['goal_diff']:>+4} {r['points']:>4}")

conn.close()
print("\n✓ Done. Now update persist.py name map and trigger a fresh scrape.")
