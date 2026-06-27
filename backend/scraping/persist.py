"""
scraping/persist.py
Saves scraped Flashscore data into the SQLite schema.
"""

import logging
import re
from datetime import datetime
from difflib import SequenceMatcher
from database import db_transaction

logger = logging.getLogger(__name__)

# ── Name normalisation map ─────────────────────────────────
# Flashscore names  →  exact DB names (from schema seed)
TEAM_NAME_MAP = {
    # Maghreb de Fès
    "maghreb fez":             "Maghreb de Fès",
    "maghreb de fès":          "Maghreb de Fès",
    "maghreb de fez":          "Maghreb de Fès",
    "mas":                     "Maghreb de Fès",
    # AS FAR
    "far rabat":               "AS FAR",
    "as far":                  "AS FAR",
    "far":                     "AS FAR",
    # Raja Casablanca
    "raja casablanca":         "Raja Casablanca",
    "raja ca":                 "Raja Casablanca",
    "raja club athletic":      "Raja Casablanca",
    "rca":                     "Raja Casablanca",
    # Wydad AC
    "wydad ac":                "Wydad AC",
    "wydad athletic":          "Wydad AC",
    "wydad athletic club":     "Wydad AC",
    "wac":                     "Wydad AC",
    # RS Berkane
    "berkane":                 "RS Berkane",
    "rs berkane":              "RS Berkane",
    "renaissance berkane":     "RS Berkane",
    "rsb":                     "RS Berkane",
    # COD Meknès
    "cod meknes":              "COD Meknès",
    "cod meknès":              "COD Meknès",
    "cod":                     "COD Meknès",
    # Difaâ El Jadidi
    "difaa el jadidi":         "Difaâ El Jadidi",
    "difaâ el jadidi":         "Difaâ El Jadidi",
    "dhj":                     "Difaâ El Jadidi",
    # FUS Rabat
    "fus rabat":               "FUS Rabat",
    "fus":                     "FUS Rabat",
    # Kawkab Marrakech
    "kawkab marrakech":        "Kawkab Marrakech",
    "kacm":                    "Kawkab Marrakech",
    # Renaissance Zemamra
    "renaissance zemamra":     "Renaissance Zemamra",
    "zemamra":                 "Renaissance Zemamra",
    "rze":                     "Renaissance Zemamra",
    # Hassania Agadir
    "hassania agadir":         "Hassania Agadir",
    "hassania usm agadir":     "Hassania Agadir",
    "husa":                    "Hassania Agadir",
    # Ittihad Tanger
    "ir tanger":               "Ittihad Tanger",
    "irt tanger":              "Ittihad Tanger",
    "ittihad tanger":          "Ittihad Tanger",
    "irt":                     "Ittihad Tanger",
    # Dcheira
    "dcheira":                 "Dcheira",
    "dch":                     "Dcheira",
    # Union Touarga
    "union touarga":           "Union Touarga",
    "uto":                     "Union Touarga",
    # Yacoub El Mansour
    "yacoub el mansour":       "Yacoub El Mansour",
    "yem":                     "Yacoub El Mansour",
    # Olympique de Safi
    "olympique de safi":       "Olympique de Safi",
    "olympic safi":            "Olympique de Safi",
    "ocs":                     "Olympique de Safi",
}


def _normalise_date(raw: str) -> str:
    """
    Normalize Flashscore dates to ISO format.
    '31.10.2025' -> '2025-10-31'
    '01.02. 16:00' -> '2026-02-01 16:00'
    """
    raw = raw.strip()
    if not raw:
        return ""

    # Case 1: Full date DD.MM.YYYY (optionally with time)
    # e.g. "31.10.2025" or "31.10.2025 20:00"
    full_date_match = re.match(r"(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}:\d{2}))?", raw)
    if full_date_match:
        d, m, y, t = full_date_match.groups()
        time_str = t if t else "00:00"
        return f"{y}-{m}-{d} {time_str}"

    # Case 2: Short date DD.MM. (with time)
    # e.g. "01.02. 16:00"
    short_date_match = re.match(r"(\d{2})\.(\d{2})\.\s*(\d{2}:\d{2})?", raw)
    if short_date_match:
        d, m, t = short_date_match.groups()
        time_str = t if t else "00:00"
        
        # Determine year based on Botola 25/26 season
        # September to December -> 2025
        # January to May -> 2026
        month = int(m)
        year = "2025" if month >= 9 else "2026"
        return f"{year}-{m}-{d} {time_str}"

    return raw

def _normalise_name(raw: str) -> str:
    """Map a Flashscore team name to the DB canonical name."""
    key = raw.strip().lower()

    # Exact map lookup
    if key in TEAM_NAME_MAP:
        return TEAM_NAME_MAP[key]

    # Partial match
    for k, v in TEAM_NAME_MAP.items():
        if k in key or key in k:
            return v

    # Fuzzy fallback
    best, best_score = raw, 0.0
    for k, v in TEAM_NAME_MAP.items():
        score = SequenceMatcher(None, key, k).ratio()
        if score > best_score:
            best_score, best = score, v
    if best_score > 0.6:
        logger.debug(f"Fuzzy matched '{raw}' → '{best}' ({best_score:.2f})")
        return best

    logger.warning(f"No name match for '{raw}' — using raw")
    return raw


def _get_or_create_season(conn) -> int:
    """Return id of the current season, creating it if needed."""
    row = conn.execute(
        "SELECT id FROM seasons WHERE is_current=1 LIMIT 1"
    ).fetchone()
    if row:
        return row["id"]

    # Create 2025/2026 season
    cur = conn.execute(
        """INSERT INTO seasons (name, start_date, end_date, is_current)
           VALUES (?, ?, ?, 1)""",
        ("2025-26", "2025-09-12", "2026-05-11")
    )
    logger.info(f"Created season 2025-26 with id={cur.lastrowid}")
    return cur.lastrowid


def _get_team_id(conn, name: str) -> int | None:
    """Return team id by canonical name."""
    canonical = _normalise_name(name)
    row = conn.execute(
        "SELECT id FROM teams WHERE name=?", (canonical,)
    ).fetchone()
    if row:
        return row["id"]

    # Auto-insert unknown team so we never silently drop data
    cur = conn.execute(
        "INSERT OR IGNORE INTO teams (name, short_name, league) VALUES (?, ?, 'Botola Pro')",
        (canonical, canonical[:4].upper())
    )
    new_id = cur.lastrowid or conn.execute(
        "SELECT id FROM teams WHERE name=?", (canonical,)
    ).fetchone()["id"]
    logger.warning(f"Auto-inserted unknown team '{canonical}' id={new_id}")
    return new_id


# ── Public entry point ─────────────────────────────────────

def persist_scraped_data(data: dict) -> dict:
    """
    Save scraped standings + fixtures into SQLite.

    Args:
        data: dict with keys 'standings' and 'fixtures'
              as returned by BotolaFixScraper().run()["data"]

    Returns:
        dict with counts of rows saved/updated.
    """
    standings_saved = 0
    fixtures_saved  = 0
    errors          = []

    with db_transaction() as conn:
        season_id = _get_or_create_season(conn)

        # ── STANDINGS ─────────────────────────────────────
        for row in data.get("standings", []):
            try:
                team_id = _get_team_id(conn, row["team"])
                if not team_id:
                    continue

                conn.execute("""
                    INSERT INTO standings
                        (season_id, team_id, position, played, won, drawn, lost,
                         goals_for, goals_against, goal_diff, points, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                    ON CONFLICT(season_id, team_id) DO UPDATE SET
                        position       = excluded.position,
                        played         = excluded.played,
                        won            = excluded.won,
                        drawn          = excluded.drawn,
                        lost           = excluded.lost,
                        goals_for      = excluded.goals_for,
                        goals_against  = excluded.goals_against,
                        goal_diff      = excluded.goal_diff,
                        points         = excluded.points,
                        updated_at     = datetime('now')
                """, (
                    season_id,
                    team_id,
                    row.get("rank"),
                    row.get("played", 0),
                    row.get("wins",   0),
                    row.get("draws",  0),
                    row.get("losses", 0),
                    row.get("gf",     0),
                    row.get("ga",     0),
                    row.get("gd",     0),
                    row.get("points", 0),
                ))
                standings_saved += 1

            except Exception as e:
                errors.append(f"Standing row error: {e} | row={row}")
                logger.error(errors[-1])

        # ── FIXTURES ──────────────────────────────────────
        for fix in data.get("fixtures", []):
            try:
                home_id = _get_team_id(conn, fix["home"])
                away_id = _get_team_id(conn, fix["away"])
                if not home_id or not away_id:
                    continue

                status = fix.get("status", "scheduled")
                home_goals = fix.get("home_score")
                away_goals = fix.get("away_score")
                # Normalise date for DB
                match_date = _normalise_date(fix.get("date", ""))

                # Upsert by (season_id, home_team_id, away_team_id)
                conn.execute("""
                    INSERT INTO fixtures
                        (season_id, home_team_id, away_team_id,
                         match_date, status, home_goals, away_goals, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
                    ON CONFLICT(season_id, home_team_id, away_team_id) DO UPDATE SET
                        match_date  = excluded.match_date,
                        status      = excluded.status,
                        home_goals  = excluded.home_goals,
                        away_goals  = excluded.away_goals
                """, (
                    season_id,
                    home_id,
                    away_id,
                    match_date,
                    status,
                    home_goals,
                    away_goals,
                ))
                fixtures_saved += 1

            except Exception as e:
                errors.append(f"Fixture row error: {e} | fix={fix}")
                logger.error(errors[-1])

    result = {
        "standings_saved": standings_saved,
        "fixtures_saved":  fixtures_saved,
        "errors":          len(errors),
    }
    logger.info(f"Persist complete: {result}")
    return result
