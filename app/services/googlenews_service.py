from pygooglenews import GoogleNews
import json
from app.services.db import get_db, query_db
from datetime import datetime, timedelta
import dateutil.parser

def upsert_news(items):
    db = get_db()
    for item in items:
        try:
            # Parse date to ISO format if possible
            pub_date = item.get('publishedAt')
            if pub_date:
                try:
                     # Standardize to YYYY-MM-DDTHH:MM:SS format for easier LIKE matching
                     dt = dateutil.parser.parse(pub_date)
                     if dt.tzinfo:
                         dt = dt.astimezone(None).replace(tzinfo=None) # Localize/Normalize
                     pub_date = dt.strftime("%Y-%m-%d %H:%M:%S")
                except:
                     pass

            db.execute(
                """
                INSERT INTO news_articles (title, url, published_at, source, snippet)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(url) DO UPDATE SET
                    title=excluded.title,
                    snippet=excluded.snippet,
                    published_at=COALESCE(excluded.published_at, news_articles.published_at)
                """,
                (
                    item.get('title'),
                    item.get('url'),
                    pub_date,
                    item.get('source', {}).get('name'),
                    item.get('description')
                )
            )
        except Exception as e:
            print(f"Error upserting news item: {e}")
    db.commit()

def get_stored_news(date_str=None, limit=100):
    query = "SELECT * FROM news_articles"
    params = []
    
    if date_str:
        # Assuming date_str is YYYY-MM-DD
        query += " WHERE published_at LIKE ?"
        params.append(f"{date_str}%")
    
    query += " ORDER BY published_at DESC LIMIT ?"
    params.append(limit or 200)
    
    rows = query_db(query, params)
    return [dict(row) for row in rows]

def is_quality_news(item):
    title = item.get('title', '')
    low_quality_patterns = [
        "Morning News", "Evening News", "News at 6", "News at 11", 
        "Latest News", "Broadcast for", "Live Stream", "Watch Live",
        "Forecast", "Weather Update"
    ]
    if any(p.lower() in title.lower() for p in low_quality_patterns):
        if len(title) < 50:
            return False
    return True

def normalize_rss_entry(entry):
    return {
        'title': entry.get('title'),
        'url': entry.get('link'),
        'publishedAt': entry.get('published'),
        'source': {'name': entry.get('source', {}).get('title')},
        'description': entry.get('summary') or entry.get('title')
    }

def aggregate_news():
    """Aggregates news across major topics."""
    topics = ['WORLD', 'NATION', 'TECHNOLOGY', 'SCIENCE', 'BUSINESS']
    all_results = []
    seen_urls = set()
    
    for topic in topics:
        data = fetch_top_news(topic=topic)
        if 'results' in data:
            for item in data['results']:
                url = item.get('url')
                if url and url not in seen_urls and is_quality_news(item):
                    all_results.append(item)
                    seen_urls.add(url)
                    
    all_results.sort(key=lambda x: x.get('publishedAt') or '', reverse=True)
    return {'results': all_results[:100]}

def fetch_top_news(topic=None, geo=None):
    """
    Fetches news from Google News RSS.
    """
    if topic == 'AGGREGATE':
        return aggregate_news()

    gn = GoogleNews(lang='en', country='US')
    try:
        if topic == 'EVERYTHING':
            search = gn.search("news", when='1d')
        elif topic:
            search = gn.topic_headlines(topic.upper())
        elif geo:
            search = gn.geo_headlines(geo)
        else:
            search = gn.top_news()
            
        entries = search.get('entries', [])
        results = [normalize_rss_entry(e) for e in entries]
        
        results = [r for r in results if is_quality_news(r)]

        for r in results:
            if r.get('publishedAt'):
                try:
                    dt = dateutil.parser.parse(r['publishedAt'])
                    r['publishedAt'] = dt.isoformat()
                except:
                    pass

        results.sort(key=lambda x: x.get('publishedAt') or '', reverse=True)
        upsert_news(results)
            
        return {'results': results}
    except Exception as e:
        print(f"Google News Fetch Error: {e}")
        return {'error': str(e)}

def get_topics():
    return ['WORLD', 'NATION', 'BUSINESS', 'TECHNOLOGY', 'ENTERTAINMENT', 'SPORTS', 'SCIENCE', 'HEALTH']

def fetch_news_archive(date_str, q=None):
    """
    Fetches news for a specific date and optional query.
    """
    try:
        target_date = datetime.strptime(date_str, "%Y-%m-%d")
        days_diff = (datetime.now() - target_date).days
        
        if q:
             stored = get_stored_news(date_str)
             q_lower = q.lower()
             filtered = [s for s in stored if q_lower in s['title'].lower() or q_lower in (s['snippet'] or '').lower()]
             
             if len(filtered) < 3 and days_diff <= 30:
                  search_q = q
                  gn = GoogleNews(lang='en', country='US')
                  next_day = (target_date + timedelta(days=1)).strftime("%Y-%m-%d")
                  
                  print(f"Fetching Google News Search Archive for '{search_q}' on {date_str}")
                  search = gn.search(search_q, from_=date_str, to_=next_day)
                  entries = search.get('entries', [])
                  upsert_news([normalize_rss_entry(e) for e in entries])
                  
        stored = get_stored_news(date_str)
        
        if not stored and not q and days_diff <= 7:
            gn = GoogleNews(lang='en', country='US')
            next_day = (target_date + timedelta(days=1)).strftime("%Y-%m-%d")
            search = gn.search("news", from_=date_str, to_=next_day)
            upsert_news([normalize_rss_entry(e) for e in search.get('entries', [])])
            stored = get_stored_news(date_str)

        results = []
        for row in stored:
            results.append({
                'title': row['title'],
                'url': row['url'],
                'publishedAt': row['published_at'],
                'source': {'name': row['source']},
                'description': row['snippet']
            })
        
        results.sort(key=lambda x: x.get('publishedAt') or '', reverse=True)
        return {'results': results}
    except Exception as e:
        print(f"Archive Fetch Error: {e}")
        return {'error': str(e)}

def search_stored_articles(query_str):
    q = f"%{query_str}%"
    rows = query_db(
        "SELECT * FROM news_articles WHERE title LIKE ? OR snippet LIKE ? ORDER BY published_at DESC LIMIT 50", 
        (q, q)
    )
    results = []
    for row in rows:
        results.append({
            'title': row['title'],
            'url': row['url'],
            'publishedAt': row['published_at'],
            'source': {'name': row['source']},
            'description': row['snippet']
        })
    return results
