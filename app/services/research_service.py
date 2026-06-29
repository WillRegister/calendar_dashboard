import feedparser
import urllib.parse
from datetime import datetime
from app.services.db import get_db

ARXIV_API_URL = "https://export.arxiv.org/api/query?"

def fetch_arxiv_papers(query="all:science", start=0, max_results=20):
    """
    Fetches papers from arXiv using their API.
    query example: 'all:electron' or 'cat:astro-ph.SR'
    """
    params = {
        'search_query': query,
        'start': start,
        'max_results': max_results,
        'sortBy': 'submittedDate',
        'sortOrder': 'descending'
    }
    
    url = ARXIV_API_URL + urllib.parse.urlencode(params)
    print(f"Fetching arXiv from: {url}") # Internal debug
    
    try:
        feed = feedparser.parse(url)
    except Exception as e:
        print(f"Feedparser failed: {e}")
        return []
    
    results = []
    if not hasattr(feed, 'entries'):
        print(f"Feed has no entries. Status: {getattr(feed, 'status', 'N/A')}")
        return []

    for entry in feed.entries:
        # Extract authors - feedparser sometimes puts them in entry.author or entry.authors
        authors_list = []
        if hasattr(entry, 'authors'):
            authors_list = [a.name for a in entry.authors if hasattr(a, 'name')]
        elif hasattr(entry, 'author'):
            authors_list = [entry.author]
        
        authors = ", ".join(authors_list)
        
        # Clean title
        title = getattr(entry, 'title', 'No Title').replace('\n', ' ').strip()
        link = getattr(entry, 'link', '#')
        summary = getattr(entry, 'summary', '').replace('\n', ' ').strip()
        published_at = getattr(entry, 'published', datetime.utcnow().isoformat())
        
        # Category
        category = ""
        if hasattr(entry, 'arxiv_primary_category'):
            category = entry.arxiv_primary_category.get('term', '')
        elif hasattr(entry, 'category'):
             category = entry.category
        
        item = {
            'title': title,
            'url': link,
            'authors': authors,
            'summary': summary,
            'published_at': published_at,
            'category': category
        }
        results.append(item)
    
    # Optional: Upsert into DB
    if results:
        upsert_research(results)
    
    return results

def upsert_research(items):
    db = get_db()
    for item in items:
        try:
            db.execute("""
                INSERT INTO research_articles (title, url, authors, summary, published_at, category)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(url) DO UPDATE SET
                    title=excluded.title,
                    authors=excluded.authors,
                    summary=excluded.summary,
                    published_at=excluded.published_at,
                    category=excluded.category
            """, (
                item['title'], 
                item['url'], 
                item['authors'], 
                item['summary'], 
                item['published_at'],
                item['category']
            ))
        except Exception as e:
            print(f"Error upserting research item: {e}")
    db.commit()

def search_research_db(query=None, limit=50):
    db = get_db()
    sql = "SELECT * FROM research_articles"
    params = []
    
    if query:
        sql += " WHERE title LIKE ? OR summary LIKE ? OR authors LIKE ?"
        q = f"%{query}%"
        params = [q, q, q]
        
    sql += " ORDER BY published_at DESC LIMIT ?"
    params.append(limit)
    
    rows = db.execute(sql, params).fetchall()
    return [dict(r) for r in rows]
