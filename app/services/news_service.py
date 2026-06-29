import requests
import json
import os
from flask import current_app
from app.services.db import get_db, query_db
from datetime import datetime

# NYT API KEY should be in os.environ or app.config
# We'll try to fetch it dynamically
def get_api_key():
    return os.environ.get('NYT_API_KEY') or current_app.config.get('NYT_API_KEY')

def fetch_nyt_top_stories():
    """
    Fetches today's top stories.
    Uses 'topstories/v2/home.json' or 'mostpopular/v2/mostviewed/all-sections/1.json'
    User preferred 'Popular Articles', but also mentioned 'Top Stories'.
    Let's try Top Stories (Homepage) first as it is more diverse.
    """
    api_key = get_api_key()
    if not api_key:
        return {"error": "API Key missing"}

    today_str = datetime.now().strftime('%Y-%m-%d')
    cache_key = f"latest-{today_str}"

    # Check Cache
    cached = query_db("SELECT data FROM news_cache WHERE cache_key = ?", (cache_key,), one=True)
    if cached:
        return json.loads(cached['data'])

    # Fetch
    # Switching to Most Popular API (Viewed 1 day) as user has this enabled
    # Top Stories might strictly require 'Top Stories' permission
    url = f"https://api.nytimes.com/svc/mostpopular/v2/viewed/1.json?api-key={api_key}"
    
    try:
        resp = requests.get(url, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            # Most Popular results are in 'results' list, similar to Top Stories
            # But structure is slightly different (e.g. 'media' vs 'multimedia')
            # We might need to normalize it for the frontend or just let frontend handle quirks?
            # Frontend expects: title, abstract, url, published_date, multimedia/media
            
            # Normalize 'media' to 'multimedia' for consistency with frontend code
            results = data.get('results', [])
            for item in results:
                if 'media' in item and item['media']:
                    # Extract 'media-metadata' as 'multimedia'
                    # Item['media'] is a list, usually one item with 'media-metadata' list
                    media_item = item['media'][0]
                    if 'media-metadata' in media_item:
                        item['multimedia'] = media_item['media-metadata']
            
            # Update data structure
            data['results'] = results

            # Store
            db = get_db()
            db.execute(
                "INSERT OR REPLACE INTO news_cache (cache_key, data) VALUES (?, ?)",
                (cache_key, json.dumps(data))
            )
            db.commit()
            return data
        else:
            return {"error": f"NYT API Error: {resp.status_code}", "raw": resp.text}
    except Exception as e:
        return {"error": str(e)}

def fetch_nyt_archive(date_str):
    """
    Fetches archive for a specific date (YYYY-MM-DD).
    NYT Archive is by Month (YYYY/M.json).
    We fetch the whole month, cache it, then filter for the Day.
    """
    api_key = get_api_key()
    if not api_key:
        return {"error": "API Key missing"}

    try:
        dt = datetime.strptime(date_str, '%Y-%m-%d')
        year = dt.year
        month = dt.month
        day = dt.day
    except ValueError:
        return {"error": "Invalid date format"}

    cache_key = f"archive-{year}-{month}"

    # Check Cache (for the whole month)
    cached = query_db("SELECT data FROM news_cache WHERE cache_key = ?", (cache_key,), one=True)
    
    full_month_data = None
    if cached:
        full_month_data = json.loads(cached['data'])
    else:
        # Fetch Month Archive
        url = f"https://api.nytimes.com/svc/archive/v1/{year}/{month}.json?api-key={api_key}"
        resp = requests.get(url, timeout=15) # Archive can be large
        if resp.status_code == 200:
            full_month_data = resp.json()
            # Store whole month
            db = get_db()
            db.execute(
                "INSERT OR REPLACE INTO news_cache (cache_key, data) VALUES (?, ?)",
                (cache_key, json.dumps(full_month_data))
            )
            db.commit()
        else:
            return {"error": f"NYT API Error: {resp.status_code}"}

    # Filter for specific day
    if full_month_data and 'response' in full_month_data and 'docs' in full_month_data['response']:
        docs = full_month_data['response']['docs']
        # Filter by publication date match
        # pub_date format: "2023-10-30T00:00:00+0000"
        day_docs = []
        target_day_str = f"{year}-{month:02d}-{day:02d}"
        
        for doc in docs:
            if doc.get('pub_date', '').startswith(target_day_str):
                day_docs.append(doc)
        
        # Sort/Prioritize
        # 1. Page 1 (print_page = "1")
        # 2. Section "A"
        # 3. Document type "article"
        
        def sort_score(d):
            score = 0
            pp = d.get('print_page', '0')
            if pp == '1': score += 10
            elif pp: score += 5
            
            if d.get('section_name') == 'Front Page': score += 20
            
            return score

        day_docs.sort(key=sort_score, reverse=True)
        
        return {"status": "OK", "results": day_docs[:20]} # Return top 20
    
    return {"status": "OK", "results": []}
