from flask import Blueprint, request, jsonify
from app.services.googlenews_service import fetch_top_news, fetch_news_archive

bp = Blueprint('news', __name__, url_prefix='/api/news')

@bp.route('/latest')
def latest_news():
    topic = request.args.get('topic')
    geo = request.args.get('geo')
    data = fetch_top_news(topic=topic, geo=geo)
    return jsonify(data)

@bp.route('/archive')
def archive_news():
    date_arg = request.args.get('date')
    q = request.args.get('q')
    if not date_arg:
        return jsonify({"error": "Date required"}), 400
    
    data = fetch_news_archive(date_arg, q=q)
    return jsonify(data)
