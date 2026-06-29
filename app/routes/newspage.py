from flask import Blueprint, render_template, request, jsonify
from app.services.newsapi_service import fetch_top_headlines, search_news

bp = Blueprint('news_page', __name__, url_prefix='/news')

@bp.route('/')
def index():
    return render_template('news.html')

@bp.route('/api/top')
def get_top():
    data = fetch_top_headlines()
    return jsonify(data)

@bp.route('/api/search')
def get_search():
    q = request.args.get('q')
    if not q:
        return jsonify({"error": "No query provided"})
    data = search_news(q)
    return jsonify(data)
