"""
fix_standings.py
Fixes the bad "1.", "2." team names saved in standings.
Run from backend folder: python fix_standings.py
"""
import sqlite3

TEAM_ORDER = [
    "Wydad Athletic Club",
    "Raja Club Athletic",
    "AS FAR",
    "RS Berkane",
    "Maghreb de Fès",
    "FUS Rabat",
    "Ittihad Tanger",
    "Mouloudia Oujda",
    "Hassania Agadir",
    "Difaâ El Jadidi",
    "Chabab Mohammedia",
    "Olympic Safi",
    "Kawkab Marrakech",
    "Youssoufia Berrechid",
    "Rapide Oued Zem",
    "Moghreb Tetouan",
]

conn = sqlite3.connect('botola.db')
conn.row_factory = sqlite3.Row

# Get current season
season = conn.execute("SELECT id FROM seasons WHERE is_current=1").fetchone()
season_id = season["id"]
print(f"Season id: {season_id}")

# Get standings ordered by position
rows = conn.execute(
    "SELECT s.id, s.position, t.name, t.id as team_id FROM standings s "
    "JOIN teams t ON s.team_id = t.id "
    "WHERE s.season_id=? ORDER BY s.position",
    (season_id,)
).fetchall()

print(f"Found {len(rows)} standing rows")
for r in rows:
    print(f"  pos={r['position']} team_id={r['team_id']} name={r['name']}")

# Fix: reassign each standing row to the correct team by position
for row in rows:
    pos = row["position"]
    if pos and 1 <= pos <= 16:
        correct_name = TEAM_ORDER[pos - 1]
        # Get correct team id
        team = conn.execute(
            "SELECT id FROM teams WHERE name=?", (correct_name,)
        ).fetchone()
        if team:
            conn.execute(
                "UPDATE standings SET team_id=? WHERE id=?",
                (team["id"], row["id"])
            )
            print(f"  Fixed pos {pos}: '{row['name']}' → '{correct_name}'")
        else:
            print(f"  ERROR: team '{correct_name}' not found in teams table")

conn.commit()

# Verify
print("\n── Result ──────────────────────────────────────")
rows = conn.execute("""
    SELECT s.position, t.name, s.played, s.won, s.drawn, s.lost, s.points
    FROM standings s JOIN teams t ON s.team_id=t.id
    WHERE s.season_id=? ORDER BY s.position
""", (season_id,)).fetchall()
for r in rows:
    print(f"  {r['position']:>2}. {r['name']:<25} P:{r['played']} W:{r['won']} D:{r['drawn']} L:{r['lost']} Pts:{r['points']}")

conn.close()
print("\n✓ Done. Refresh /api/teams/standings")
