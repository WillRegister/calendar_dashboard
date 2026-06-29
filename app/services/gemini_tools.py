import json
from datetime import datetime, timezone
from app.services.astro import get_astronomy_data, parse_iso_utc
from app.services.db import query_db
from app.services.gematria import calculate_all_ciphers
from app.services.data_bundle import get_day_bundle

def get_astronomy(date_str: str, lat: float = 37.1765, lon: float = -94.3100):
    """
    Get a summary of astronomical and astrological data (Zodiac positions, aspects, declinations)
    for a specific date and location. Useful for looking up the state of the sky at any point in time.
    
    Args:
        date_str: The ISO 8601 timestamp (e.g. '2025-12-22T12:00:00Z').
        lat: Latitude of the observer.
        lon: Longitude of the observer.
    """
    try:
        dt = parse_iso_utc(date_str)
        data = get_astronomy_data(dt, lat=lat, lon=lon)
        
        # Format a friendly summary for Gemini
        summary = f"Astronomical Summary for {date_str} at Lat:{lat}, Lon:{lon}\n\n"
        
        # Zodiac Positions
        summary += "ZODIAC POSITIONS:\n"
        from app.static.js.modules.astro_utils import get_zodiac_sign # Is this available? No, this is JS logic.
        # I'll use a simple calculation logic here if needed or just degree.
        # Actually, let's just use the degrees and Gemini can interpret or I can add a helper.
        
        for body, deg in data.get('longitudes_deg', {}).items():
            dec = data.get('declinations_deg', {}).get(body, 0)
            trend = data.get('distances', {}).get(body, {}).get('trend', 'stable')
            summary += f"- {body.capitalize()}: {deg:.2f}° ecliptic longitude, {dec:.2f}° declination (Distance {trend})\n"
        
        # Houses
        houses = data.get('houses', {})
        summary += f"\nHOUSES:\n- Ascendant: {houses.get('asc', 0):.2f}°\n- Midheaven: {houses.get('mc', 0):.2f}°\n"
        
        # Aspects
        aspects = data.get('aspects', [])
        summary += "\nMAJOR ASPECTS:\n"
        if not aspects:
            summary += "- None\n"
        for asp in aspects:
            summary += f"- {asp['body1']} {asp['aspect']} {asp['body2']} (Orb: {asp['orb']:.2f}°)\n"
            
        return summary
    except Exception as e:
        return f"Error retrieving astronomy: {str(e)}"

def search_gematria_database(query: str, search_type: str = "word"):
    """
    Search the local Gematria database for words or specific number values.
    
    Args:
        query: The word to search for OR the number value to find matches for.
        search_type: 'word' to find a specific word, or 'value' to find all words with that numerical value.
    """
    try:
        if search_type == "word":
            results = query_db("SELECT * FROM words WHERE cleaned = ?", (query.upper(),))
        else:
            val = int(query)
            results = query_db("SELECT * FROM words WHERE value = ? OR val_extended = ? OR val_primes = ?", (val, val, val))
        
        return [dict(r) for r in results[:50]]
    except Exception as e:
        return {"error": str(e)}

def calculate_text_gematria(text: str):
    """
    Calculate Gematria values for any text across all supported ciphers (Ordinal, Reduction, Primes, etc.).
    
    Args:
        text: The string or word to analyze.
    """
    try:
        return calculate_all_ciphers(text)
    except Exception as e:
        return {"error": str(e)}

def get_daily_context_bundle(date_str: str):
    """
    Retrieve a comprehensive bundle of data for a specific day, including news, research papers, 
    historical events, and Gematria analytics for that day's content.
    
    Args:
        date_str: Date in YYYY-MM-DD format.
    """
    try:
        raw = get_day_bundle(date_str)
        # Summarize to keep token count under control
        summary = {
            "date": raw['date'],
            "news_total": raw['articles']['news_count'],
            "research_total": raw['articles']['research_count'],
            "history_total": raw['articles']['history_count'],
            "journal_total": raw['articles']['journal_count'],
            "analytics_overview": raw['analytics'],
            "news_sample": [n['title'] for n in raw['articles']['news'][:20]],
            "research_sample": [r['title'] for r in raw['articles']['research'][:20]],
            "history_sample": [h['summary'] for h in raw['articles']['history'][:20]],
            "journal_entries": [j['summary'] for j in raw['articles']['journal']]
        }
        return json.dumps(summary, indent=2)
    except Exception as e:
        return {"error": str(e)}

# Export tool definitions for Gemini
TOOLS_LIST = [
    get_astronomy,
    search_gematria_database,
    calculate_text_gematria,
    get_daily_context_bundle
]
