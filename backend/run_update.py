"""
run_update.py
Executes the scraper and persists the data to the DB.
"""
import logging
from scraping.scraper import BotolaFixScraper
from scraping.persist import persist_scraped_data

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

def main():
    print("Starting Botola Pro 25/26 Data Update...")
    
    # 1. Scrape
    scraper = BotolaFixScraper()
    result = scraper.run()
    
    data = result["data"]
    
    # 2. Persist
    print("\nPersisting data to database...")
    stats = persist_scraped_data(data)
    
    print(f"\nUpdate Complete!")
    print(f"- Standings updated: {stats['standings_saved']}")
    print(f"- Fixtures/Results updated: {stats['fixtures_saved']}")
    print(f"- Errors encountered: {stats['errors']}")

if __name__ == "__main__":
    main()
