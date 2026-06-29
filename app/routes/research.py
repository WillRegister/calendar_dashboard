from flask import Blueprint, jsonify, request
from app.services.research_service import fetch_arxiv_papers, search_research_db

bp = Blueprint('research', __name__)

@bp.route('/api/research/search')
def api_research_search():
    query = request.args.get('q', 'all:science')
    max_results = request.args.get('limit', 20, type=int)
    
    # Try fetching fresh results
    try:
        results = fetch_arxiv_papers(query=query, max_results=max_results)
        return jsonify({"results": results})
    except Exception as e:
        # Fallback to DB
        results = search_research_db(query=query if query != 'all:science' else None, limit=max_results)
        return jsonify({"results": results, "error": str(e), "source": "db_fallback"})

@bp.route('/api/research/latest')
def api_research_latest():
    # Default high-level science categories
    # cs.AI (AI), astro-ph (Astrophysics), physics.gen-ph (General Physics)
    results = search_research_db(limit=50)
    if not results:
        results = fetch_arxiv_papers(query="all:science", max_results=30)
    return jsonify({"results": results})
