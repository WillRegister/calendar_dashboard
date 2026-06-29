import requests
import json
import re
import html
from flask import current_app
from app.services.db import get_db, query_db
from app.services.text import analyze_text
from app.services.astro import get_astronomy_data
from datetime import datetime

def get_history_data(month, day, date_str):
    """
    Fetches historical data for a given month and day.
    Uses cached data if available.
    """
    date_key = f"{month:02d}-{day:02d}"
    
    # 1. Check Cache
    cached = query_db("SELECT data FROM history_cache WHERE date_key = ?", (date_key,), one=True)
    if cached:
        data = json.loads(cached['data'])
    else:
        # 2. Fetch External
        url = f"https://today.zenquotes.io/api/{month}/{day}"
        try:
            resp = requests.get(url, timeout=5)
            if resp.status_code == 200:
                data = resp.json()
                # Store in DB
                db = get_db()
                db.execute(
                    "INSERT OR REPLACE INTO history_cache (date_key, data) VALUES (?, ?)",
                    (date_key, json.dumps(data))
                )
                db.commit()
            else:
                return {"error": "upstream api error"}
        except Exception as e:
            return {"error": str(e)}

    # 3. Process and Enrichment
    prefix_re = re.compile(r'^\s*(?:<a [^>]+>)?((?:AD\s+)?\d+(?:\s?BC)?)(?:</a>)?\s*(?:&#8211;|&#8212;|&ndash;|&mdash;|–|—|--|-)\s*', re.I)
    cite_re = re.compile(r'(?:&#91;|\[)\s*\d+\s*(?:&#93;|\])', re.I)

    def get_year_val(y_str):
        y_str = str(y_str).upper()
        if 'BC' in y_str:
            match = re.search(r'(\d+)', y_str)
            if match:
                num = int(match.group(1))
                return 1 - num
        match = re.search(r'(\d+)', y_str)
        return int(match.group(1)) if match else 0

    def clean_history_text(raw):
        if not raw: return ""
        text = html.unescape(raw)
        text = prefix_re.sub('', text)
        text = cite_re.sub('', text)
        return text.strip()

    def process_items(items):
        if not items: return []
        for item in items:
            raw_html = item.get('html', '')
            raw_text = item.get('text', '')
            
            # Extract year before cleaning
            match = prefix_re.search(html.unescape(raw_html)) or prefix_re.search(html.unescape(raw_text))
            
            item_year_val = None
            if match:
                year_str = match.group(1)
                item['year'] = year_str
                item_year_val = get_year_val(year_str)
            elif item.get('year'):
                item_year_val = get_year_val(str(item['year']))

            # Clean for display
            if 'html' in item:
                item['html'] = clean_history_text(item['html'])
            if 'text' in item:
                item['text'] = clean_history_text(item['text'])

        return items

    if isinstance(data, dict) and 'data' in data:
        for cat in ['Events', 'Births', 'Deaths']:
            if cat in data['data']:
                data['data'][cat] = process_items(data['data'][cat])
    
    try:
        dt = datetime.fromisoformat(date_str)
        data['day_astro'] = get_astronomy_data(dt, include_events=False)
    except:
        data['day_astro'] = None

    return data
