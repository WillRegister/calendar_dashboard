import requests
import json
import os
from flask import current_app
from app.services.db import get_db, query_db
from datetime import datetime, timedelta

def get_newsapi_key():
    return os.environ.get('NEWSAPI_KEY') or current_app.config.get('NEWSAPI_KEY')

def fetch_top_headlines(date_str=None):
    """
    Fetches US top headlines from NewsAPI.org.
    Stores a daily snapshot. Refreshes if the snapshot is for today and > 2 hours old.
    """
    api_key = get_newsapi_key()
    if not api_key:
        return {"error": "NewsAPI Key missing"}

    now = datetime.now()
    if not date_str:
        date_str = now.strftime('%Y-%m-%d')
    
    cache_key = f"newsapi-top-headlines-{date_str}"
    
    # Check Cache
    cached = query_db("SELECT data, updated_at FROM news_cache WHERE cache_key = ?", (cache_key,), one=True)
    
    if cached:
        data = json.loads(cached['data'])
        updated_at = datetime.strptime(cached['updated_at'], '%Y-%m-%d %H:%M:%S')
        age_hours = (now - updated_at).total_seconds() / 3600
        
        # If it's NOT today (server-side), or it's fresh enough (< 2 hours), return cached
        server_today = now.strftime('%Y-%m-%d')
        if date_str != server_today or age_hours < 2:
            data['results'] = data.get('articles', [])
            return data
        
        # Otherwise, fall through and refresh (it's today and old)

    # Fetch
    url = f"https://newsapi.org/v2/top-headlines?country=us&pageSize=100&apiKey={api_key}"
    try:
        resp = requests.get(url, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            data['results'] = data.get('articles', [])
            # Store
            db = get_db()
            db.execute(
                "INSERT OR REPLACE INTO news_cache (cache_key, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                (cache_key, json.dumps(data))
            )
            db.commit()
            return data
        else:
            # If error but we have old cache, return that
            if cached:
                data = json.loads(cached['data'])
                data['results'] = data.get('articles', [])
                return data
            return {"error": f"NewsAPI Error: {resp.status_code}"}
    except Exception as e:
        if cached:
            data = json.loads(cached['data'])
            data['results'] = data.get('articles', [])
            return data
        return {"error": str(e)}

def search_news(query):
    """
    Searches (Everything endpoint).
    Cached for 12 hours per query string to be safe.
    """
    api_key = get_newsapi_key()
    if not api_key:
        return {"error": "NewsAPI Key missing"}
        
    normalized_query = query.strip().lower()
    if not normalized_query:
        return {"error": "Query empty"}

    cache_key = f"newsapi-search-{normalized_query}"
    
    # Check Cache
    cached = query_db("SELECT data, updated_at FROM news_cache WHERE cache_key = ?", (cache_key,), one=True)
    if cached:
        updated_at = datetime.strptime(cached['updated_at'], '%Y-%m-%d %H:%M:%S')
        if datetime.now() - updated_at < timedelta(hours=12):
            return json.loads(cached['data'])

    # Fetch
    url = f"https://newsapi.org/v2/everything?q={query}&sortBy=publishedAt&language=en&pageSize=100&apiKey={api_key}"
    try:
        resp = requests.get(url, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            db = get_db()
            db.execute(
                "INSERT OR REPLACE INTO news_cache (cache_key, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                (cache_key, json.dumps(data))
            )
            db.commit()
            return data
        else:
             if cached: return json.loads(cached['data'])
             return {"error": f"NewsAPI Error: {resp.status_code}"}
    except Exception as e:
        if cached: return json.loads(cached['data'])
        return {"error": str(e)}

def fetch_news_for_date(date_str):
    """
    Fetches news for a specific date (YYYY-MM-DD).
    1. Checks if we have a saved 'Top Headlines' snapshot for that day.
    2. Fallback to broad 'everything' search (top 100 popular articles).
    """
    api_key = get_newsapi_key()
    if not api_key:
        return {"error": "NewsAPI Key missing"}

    # 1. Check for Top Headlines snapshot
    snapshot_key = f"newsapi-top-headlines-{date_str}"
    cached_snapshot = query_db("SELECT data FROM news_cache WHERE cache_key = ?", (snapshot_key,), one=True)
    if cached_snapshot:
        data = json.loads(cached_snapshot['data'])
        data['results'] = data.get('articles', [])
        return data

    # 2. If no snapshot, search 'everything' for that date with max results
    cache_key = f"newsapi-archive-{date_str}"
    cached = query_db("SELECT data FROM news_cache WHERE cache_key = ?", (cache_key,), one=True)
    if cached:
        data = json.loads(cached['data'])
        data['results'] = data.get('articles', [])
        return data

    # Fetch with a very broad query to get general news for that day
    # 'news' is a good broad keyword to find most articles.
    url = f"https://newsapi.org/v2/everything?q=news&from={date_str}&to={date_str}&sortBy=popularity&language=en&pageSize=100&apiKey={api_key}"
    
    try:
        resp = requests.get(url, timeout=10)
        if resp.status_code == 200:
            data = resp.json()
            data['results'] = data.get('articles', [])
            
            db = get_db()
            db.execute(
                "INSERT OR REPLACE INTO news_cache (cache_key, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                (cache_key, json.dumps(data))
            )
            db.commit()
            return data
        else:
            return {"error": f"NewsAPI Archive Error: {resp.status_code}", "results": []}
    except Exception as e:
        return {"error": str(e), "results": []}
