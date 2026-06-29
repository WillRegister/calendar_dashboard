from flask import Blueprint, render_template, request, jsonify, url_for
from app.services.text import analyze_text

bp = Blueprint('main', __name__)

@bp.route('/projects')
def projects():
    projects = [
        {"slug": "gematria", "title": "Gematria Calculator", "description": "Compute Gematria values across multiple ciphers.", "url": "/gematria", "tags": ["tool"]},
        {"slug": "calendar", "title": "Calendar", "description": "Browse entries by date.", "url": "/calendar", "tags": ["tool"]},
        {"slug": "journal", "title": "Journal", "description": "Daily notes with astronomy data.", "url": "/journal", "tags": ["tool"]},
        {"slug": "astronomy", "title": "Astronomy", "description": "Planetary positions and moon phases.", "url": "/astronomy", "tags": ["tool"]},
        {"slug": "search", "title": "Universal Search", "description": "Query across Journal, News, and History.", "url": "/search", "tags": ["tool"]},
        {"slug": "news", "title": "Global News", "description": "Latest headlines and search powered by NewsAPI.", "url": "/news", "tags": ["tool", "api"]}
    ]
    return render_template('index.html', projects=projects)

@bp.route('/')
def calendar_page():
    return render_template('calendar.html')

@bp.route('/project/<slug>')
def project_detail(slug):
    projects = {
        "gematria": {"title": "Gematria Calculator", "description": "Compute English ordinal values for words.", "url": "/gematria"},
        "journal": {"title": "Journal", "description": "Create entries with mood, astro stamp, and gematria.", "url": "/journal"},
    }
    proj = projects.get(slug)
    if proj:
        return render_template('project_detail.html', project=proj)
    return render_template('index.html', projects=[]) # Fallback

@bp.post('/api/analyze')
def api_analyze():
    data = request.get_json(silent=True) or {}
    text = data.get('text', '')
    if not text:
        return jsonify([])
    analysis = analyze_text(text)
    return jsonify(analysis)
