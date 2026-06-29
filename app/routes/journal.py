from flask import Blueprint, render_template, request, jsonify
from app.services.journal import append_entry, load_journal_entries
from app.services.astro import get_astronomy_data, parse_iso_utc
from datetime import datetime

bp = Blueprint('journal', __name__)

@bp.route('/journal')
def journal_page():
    return render_template('journal_app.html')


@bp.get('/api/journal/entries')
def api_journal_entries():
    entries = load_journal_entries()
    date = (request.args.get("date") or "").strip()
    q = (request.args.get("q") or "").strip().lower()
    with_astro = (request.args.get("with_astro") or "").strip() in ("1", "true", "yes")
    
    out = []
    for e in entries:
        if date and e.get("date") != date: continue
        if q and q not in (e.get("notes") or "").lower(): continue
        
        item = dict(e)
        if with_astro:
            if e.get("astro"):
                item["astro"] = e.get("astro")
            else:
                try:
                    # Reconstruct DT
                    ts = e.get("timestamp")
                    if not ts:
                        ts = f"{e.get('date')}T{e.get('time')}:00Z"
                    dt = parse_iso_utc(ts)
                    item["astro"] = get_astronomy_data(dt)
                except:
                    item["astro"] = None
        out.append(item)
    return jsonify({"entries": out})

@bp.get('/api/journal/stats')
def api_journal_stats():
    entries = load_journal_entries()
    counts = {}
    for e in entries:
        d = e.get("date")
        if d:
            counts[d] = counts.get(d, 0) + 1
    return jsonify({"dates": counts})

@bp.post('/api/journal/add')
def api_journal_add():
    data = request.get_json(silent=True) or {}
    notes = data.get("notes")
    if not notes:
        return jsonify({"error": "notes required"}), 400
    
    # Process astro options if needed (stubbed)

    ts = data.get("timestamp") or datetime.utcnow().isoformat()
    if not ts.endswith("Z") and not "+" in ts:
         ts += "Z"

    entry = {
        "notes": notes,
        "mood": data.get("mood"),
        "timestamp": ts
    }

    if data.get("with_astro"):
        try:
            dt = parse_iso_utc(ts)
            lat = data.get("lat")
            lon = data.get("lon")
            # Convert empty strings to None
            lat = float(lat) if lat not in (None, "") else None
            lon = float(lon) if lon not in (None, "") else None
            
            entry["astro"] = get_astronomy_data(dt, lat=lat, lon=lon)
        except Exception as e:
            print(f"Astro error: {e}")
            pass
    
    saved = append_entry(entry)
    return jsonify(saved), 201
