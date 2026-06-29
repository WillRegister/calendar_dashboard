from datetime import datetime, timezone
from app.services.astro import get_astronomy_data
from app.services.db import query_db
from app.services.gematria import calculate_all_ciphers
import re

def get_day_bundle(date_str):
    """
    date_str: YYYY-MM-DD
    """
    try:
        dt = datetime.fromisoformat(date_str).replace(tzinfo=timezone.utc)
    except:
        dt = datetime.now(timezone.utc)
        date_str = dt.strftime("%Y-%m-%d")

    # 1. Astro Data
    # Use defaults for lat/lon/elev or passed if we want to expand this
    astro = get_astronomy_data(dt)

    # 2. News
    news_rows = query_db(
        "SELECT title, source, snippet, published_at FROM news_articles WHERE published_at LIKE ?", 
        (f"{date_str}%",)
    )
    news = [dict(r) for r in news_rows]

    # 3. Research - Try to get for this day, or fetch if empty
    research_rows = query_db(
        "SELECT title, authors, summary, category, published_at FROM research_articles WHERE published_at LIKE ?",
        (f"{date_str}%",)
    )
    research = [dict(r) for r in research_rows]
    
    # If no research for this day in DB, try to fetch some fresh ones
    if not research:
        from app.services.research_service import fetch_arxiv_papers
        # Fetch generic science/astro papers to populate for this day
        fresh = fetch_arxiv_papers("all:science", max_results=10)
        # Filter for today if possible, or just use the fresh ones if they are very recent
        research = fresh

    # 4. History (On this day)
    from app.services.history_service import get_history_data
    m = dt.month
    d = dt.day
    history_resp = get_history_data(m, d, date_str)
    
    # Standardize history events to title/summary/published_at
    history_raw = history_resp.get('data', {}).get('Events', [])
    history = []
    for h in history_raw:
        history.append({
            "title": f"History ({h.get('year', 'Unknown Year')})",
            "summary": h.get('text', ''),
            "published_at": f"{h.get('year', date_str[:4])}-{date_str[5:]}",
            "year": h.get('year')
        })

    # 5. Journal
    from app.services.journal import load_journal_entries
    all_journal_entries = load_journal_entries()
    journal_raw = [e for e in all_journal_entries if e.get('date') == date_str]
    journal = []
    for j in journal_raw:
        journal.append({
            "title": f"Journal Entry - {j.get('time', '')}",
            "summary": j.get('notes', ''),
            "published_at": j.get('timestamp') or date_str,
            "mood": j.get('mood')
        })

    # 6. Content Analysis (Gematria)
    # Combine all titles and important text for a "word cloud" style Gematria stats
    all_text = ""
    for item in news: all_text += " " + item['title']
    for item in research: all_text += " " + item['title']
    for item in history: all_text += " " + item.get('text', '')
    for item in journal: all_text += " " + (item.get('notes') or "")

    # Tokenize and calculate
    words = re.findall(r'\b\w+\b', all_text)
    word_stats = []
    # Unique words to save processing if huge
    seen = {}
    for w in words:
        if len(w) < 4: continue # Ignore very short words for density analysis
        w_up = w.upper()
        if w_up not in seen:
            analysis = calculate_all_ciphers(w_up)
            if analysis:
                seen[w_up] = analysis
                word_stats.append(analysis)
    
    # Calculate Analytics
    mean_val = 0
    top_words = []
    if word_stats:
        mean_val = sum(s['value'] for s in word_stats) / len(word_stats)
        top_words = sorted(word_stats, key=lambda x: x['value'], reverse=True)[:20]

    bundle = {
        "date": date_str,
        "astronomy": {
            "longitudes": astro.get('longitudes_deg', {}),
            "distances": astro.get('distances', {}),
            "aspects": astro.get('aspects', [])
        },
        "articles": {
            "news_count": len(news),
            "research_count": len(research),
            "history_count": len(history),
            "journal_count": len(journal),
            "news": news[:50], # Limit payload size
            "research": research[:50],
            "history": history[:50],
            "journal": journal
        },
        "analytics": {
            "word_count": len(words),
            "unique_words": len(word_stats),
            "mean_ordinal_value": round(mean_val, 2),
            "top_words_by_value": top_words
        }
    }
    
    return bundle
