"""
Botola Pro 2025/2026 — Flashscore Playwright Scraper
Scrapes standings + fixtures directly from flashscore.com (no API key needed)

Install deps:
    pip install playwright
    playwright install chromium
"""

import time
import logging
import re
from datetime import datetime

logger = logging.getLogger(__name__)

STANDINGS_URL = "https://www.flashscore.com/football/morocco/botola-pro/standings/"
FIXTURES_URL  = "https://www.flashscore.com/football/morocco/botola-pro/fixtures/"
RESULTS_URL   = "https://www.flashscore.com/football/morocco/botola-pro/results/"


def _make_browser(playwright):
    browser = playwright.chromium.launch(
        headless=True,
        args=["--no-sandbox", "--disable-dev-shm-usage"]
    )
    ctx = browser.new_context(
        user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/124.0.0.0 Safari/537.36"
        ),
        locale="en-US",
        timezone_id="Africa/Casablanca",
        viewport={"width": 1280, "height": 900},
    )
    # Block images/fonts to speed up loading
    ctx.route("**/*.{png,jpg,jpeg,gif,webp,woff,woff2,ttf,svg}", lambda r: r.abort())
    return browser, ctx


def _accept_cookies(page):
    try:
        page.click("#onetrust-accept-btn-handler", timeout=4000)
        page.wait_for_timeout(800)
    except Exception:
        pass


def scrape_standings() -> list[dict]:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser, ctx = _make_browser(p)
        page = ctx.new_page()

        try:
            page.goto(STANDINGS_URL, wait_until="networkidle", timeout=30000)
            _accept_cookies(page)
            page.wait_for_timeout(8000)

            standings = page.evaluate("""() => {
                const results = [];
                const rows = Array.from(document.querySelectorAll('[class*="row"], tr'));

                for (const row of rows) {
                    const text = row.innerText || "";
                    if (!text.includes('.')) continue;

                    const cells = Array.from(row.querySelectorAll('[class*="cell"], [class*="col"], td, div[class*="cell"]'))
                                         .map(c => c.innerText.trim())
                                         .filter(Boolean);

                    if (cells.length >= 8) {
                        const rank = parseInt(cells[0]);
                        if (isNaN(rank)) continue;

                        results.push({
                            rank:   rank,
                            team:   cells[1],
                            played: parseInt(cells[2]) || 0,
                            wins:   parseInt(cells[3]) || 0,
                            draws:  parseInt(cells[4]) || 0,
                            losses: parseInt(cells[5]) || 0,
                            gf:     parseInt((cells[6] || '0').split(':')[0]) || 0,
                            ga:     parseInt((cells[6] || '0').split(':')[1]) || 0,
                            gd:     parseInt(cells[7]) || 0,
                            points: parseInt(cells[8] || cells[cells.length-1]) || 0,
                        });
                    }
                }
                return results;
            }""")

            if not standings:
                logger.warning("Standings: No rows found")
            else:
                logger.info(f"Standings: scraped {len(standings)} teams")

            return standings

        except Exception as e:
            logger.error(f"Standings scrape error: {e}")
            return []
        finally:
            browser.close()


def scrape_fixtures() -> list[dict]:
    """Scrape upcoming fixtures."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser, ctx = _make_browser(p)
        page = ctx.new_page()

        try:
            page.goto(FIXTURES_URL, wait_until="networkidle", timeout=30000)
            _accept_cookies(page)
            page.wait_for_timeout(3000)

            page.wait_for_selector(
                "[class*='event__match'], [class*='sportName'], div[class*='match']",
                timeout=15000
            )

            fixtures = page.evaluate("""() => {
                const results = [];

                // Flashscore match rows
                const rows = document.querySelectorAll(
                    '[class*="event__match"], [class*="sportName__match"], div[id^="g_1_"]'
                );

                for (const row of rows) {
                    try {
                        const time = (row.querySelector('[class*="event__time"]') || {}).innerText || '';
                        const home = (row.querySelector('[class*="event__homeParticipant"], [class*="event__participant--home"]') || {}).innerText || '';
                        const away = (row.querySelector('[class*="event__awayParticipant"], [class*="event__participant--away"]') || {}).innerText || '';
                        const scoreHome = (row.querySelector('[class*="event__score--home"]') || {}).innerText || null;
                        const scoreAway = (row.querySelector('[class*="event__score--away"]') || {}).innerText || null;
                        const status = row.className || '';

                        if (!home || !away) continue;

                        results.push({
                            date:       time.trim(),
                            home:       home.trim(),
                            away:       away.trim(),
                            home_score: scoreHome ? parseInt(scoreHome) : null,
                            away_score: scoreAway ? parseInt(scoreAway) : null,
                            status:     status.includes('live') ? 'live' :
                                        (scoreHome !== null ? 'finished' : 'scheduled'),
                        });
                    } catch(e) {}
                }
                return results;
            }""")

            logger.info(f"Fixtures: scraped {len(fixtures)} matches")
            return fixtures

        except Exception as e:
            logger.error(f"Fixtures scrape error: {e}")
            return []
        finally:
            browser.close()


def scrape_results() -> list[dict]:
    """Scrape recent results — handles 'Show more' to get full history."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser, ctx = _make_browser(p)
        page = ctx.new_page()

        try:
            page.goto(RESULTS_URL, wait_until="networkidle", timeout=30000)
            _accept_cookies(page)
            page.wait_for_timeout(2000)

            page.wait_for_selector(
                "[class*='event__match'], [class*='sportName'], div[id^='g_1_']",
                timeout=15000
            )

            # ── Handle "Show More" ──────────────────────
            while True:
                try:
                    # Look for the "Show more matches" button
                    show_more = page.get_by_role("button", name=re.compile(r"Show more matches", re.I))
                    if show_more.is_visible():
                        logger.info("Clicking 'Show more matches'...")
                        show_more.click()
                        page.wait_for_timeout(2000) # Wait for load
                    else:
                        break
                except Exception as e:
                    logger.debug(f"No more matches to load or error: {e}")
                    break

            results = page.evaluate("""() => {
                const out = [];
                const rows = document.querySelectorAll(
                    '[class*="event__match"], [class*="sportName__match"], div[id^="g_1_"]'
                );

                for (const row of rows) {
                    try {
                        const time      = (row.querySelector('[class*="event__time"]') || {}).innerText || '';
                        const home      = (row.querySelector('[class*="event__homeParticipant"], [class*="event__participant--home"]') || {}).innerText || '';
                        const away      = (row.querySelector('[class*="event__awayParticipant"], [class*="event__participant--away"]') || {}).innerText || '';
                        const scoreHome = (row.querySelector('[class*="event__score--home"]') || {}).innerText || null;
                        const scoreAway = (row.querySelector('[class*="event__score--away"]') || {}).innerText || null;

                        if (!home || !away) continue;

                        out.push({
                            date:       time.trim(),
                            home:       home.trim(),
                            away:       away.trim(),
                            home_score: scoreHome !== null ? parseInt(scoreHome) : null,
                            away_score: scoreAway !== null ? parseInt(scoreAway) : null,
                            status:     'finished',
                        });
                    } catch(e) {}
                }
                return out;
            }""")

            logger.info(f"Results: scraped {len(results)} matches")
            return results

        except Exception as e:
            logger.error(f"Results scrape error: {e}")
            return []
        finally:
            browser.close()


class BotolaFixScraper:
    """Main scraper class — drop-in replacement, same interface as before."""

    def run(self) -> dict:
        start = time.time()
        logger.info("Starting Flashscore scrape for Botola Pro 2025/2026")

        standings = scrape_standings()
        fixtures  = scrape_fixtures()
        results   = scrape_results()

        # Merge fixtures + results into one list
        all_fixtures = results + fixtures

        return {
            "source":  "flashscore",
            "league":  "Botola Pro",
            "season":  "2025/2026",
            "data": {
                "fixtures":  all_fixtures,
                "standings": standings,
            },
            "duration": round(time.time() - start, 2)
        }


# ──────────────────────────────────────────────────────
# CLI test
# ──────────────────────────────────────────────────────
if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

    scraper = BotolaFixScraper()
    result  = scraper.run()

    fixtures  = result["data"]["fixtures"]
    standings = result["data"]["standings"]

    print(f"\nSource  : {result['source']}")
    print(f"Season  : {result['season']}")
    print(f"Duration: {result['duration']}s")

    print(f"\n{'─'*58}")
    print(f" STANDINGS ({len(standings)} teams)")
    print(f"{'─'*58}")
    if standings:
        print(f"{'#':>3}  {'Team':<26} {'P':>3} {'W':>3} {'D':>3} {'L':>3} {'GD':>4} {'Pts':>4}")
        print(f"{'─'*58}")
        for s in standings:
            print(f"{s['rank']:>3}. {s['team']:<26}{s['played']:>3} {s['wins']:>3}"
                  f" {s['draws']:>3} {s['losses']:>3} {s['gd']:>+5} {s['points']:>4}")
    else:
        print("  No standings data")

    print(f"\n{'─'*58}")
    print(f" FIXTURES/RESULTS ({len(fixtures)} total)")
    print(f"{'─'*58}")
    for f in fixtures[:10]:
        hs = f.get("home_score")
        as_ = f.get("away_score")
        score = f"{hs}-{as_}" if hs is not None else "vs"
        print(f"  {f['date']:<12} {f['home']:<22} {score:^5} {f['away']}")
