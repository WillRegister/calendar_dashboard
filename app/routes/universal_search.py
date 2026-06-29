from flask import Blueprint, jsonify, request, render_template
from app.services.db import query_db
from app.services.googlenews_service import search_stored_articles
from datetime import datetime

search_bp = Blueprint('search', __name__)

@search_bp.route('/search', methods=['GET'])
def search_page():
    return render_template('search.html')

@search_bp.route('/api/search', methods=['GET'])
def universal_search():
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify({'results': []})
    
    # 1. Journal Entries
    journal_results = []
    try:
        from app.services.journal import load_journal_entries
        entries = load_journal_entries()
        q_lower = q.lower()
        for e in entries:
            notes = (e.get('notes') or '').lower()
            date = e.get('date', '')
            if q_lower in notes or q_lower in date:
                journal_results.append({
                    'type': 'journal',
                    'date': date,
                    'title': f"Journal Entry - {date}",
                    'snippet': e.get('notes', '')[:160] + '...',
                    'url': f"/calendar?date={date}" 
                })
    except Exception as e:
        print(f"Journal Search Error: {e}")

    # 2. News Articles
    news_results = []
    try:
        articles = search_stored_articles(q)
        for a in articles:
            news_results.append({
                'type': 'news',
                'date': a['publishedAt'][:10] if a['publishedAt'] else None,
                'title': a['title'],
                'snippet': a['description'],
                'url': a['url']
            })
    except Exception as e:
        print(f"News Search Error: {e}")

    # 3. History
    history_results = []
    try:
        cache_like_rows = query_db("SELECT * FROM history_cache WHERE data LIKE ?", (f"%{q}%",))
        for row in cache_like_rows:
            date_key = row['date_key']
            history_results.append({
                'type': 'history',
                'date': f"On this day ({date_key})", 
                'title': f"History Event matching '{q}'",
                'snippet': "Found in cached history for " + date_key,
                'url': f"/calendar?date=2025-{date_key}" 
            })
    except Exception as e:
        print(f"History Search Error: {e}")

    # 4. Gematria
    word_results = []
    try:
        w_rows = query_db(
            "SELECT * FROM words WHERE text LIKE ? LIMIT 20", 
            (f"%{q}%",)
        )
        for w in w_rows:
            word_results.append({
                'type': 'gematria',
                'date': None,
                'title': w['text'],
                'snippet': f"Value: {w['value']} (Ordinal)",
                'url': '#'
            })
        
        if q.isdigit():
            val = int(q)
            # Search all major ciphers for this value
            cols = ["value", "val_extended", "val_reverse_extended", "val_reverse_ordinal", "val_reverse_reduction", "val_primes", "val_reduction"]
            where_clause = " OR ".join([f"{col} = ?" for col in cols])
            v_rows = query_db(f"SELECT * FROM words WHERE {where_clause} LIMIT 20", tuple([val] * len(cols)))
            for w in v_rows:
                word_results.append({
                    'type': 'gematria',
                    'date': None,
                    'title': f"{w['text']} ({q})",
                    'snippet': "Matches as Gematria value",
                    'url': '#'
                })

    except Exception as e:
        print(f"Word Search Error: {e}")

    combined = journal_results + news_results + history_results + word_results
    # Sort by date descending where possible
    combined.sort(key=lambda x: x['date'] or '', reverse=True)
    
    return jsonify({'results': combined})
