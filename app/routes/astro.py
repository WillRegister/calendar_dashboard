from flask import Blueprint, render_template, jsonify, request
from app.services.astro import get_astronomy_data, ensure_events_for_month
from app.services.db import query_db
from datetime import datetime, timezone

bp = Blueprint('astro', __name__)

@bp.route('/astronomy')
def astronomy_page():
    return render_template('astronomy.html')

@bp.get('/api/astro/now')
def api_astro_now():
    # Helper to parse optional lat/lon/elev or use defaults
    lat = request.args.get('lat', type=float)
    lon = request.args.get('lon', type=float)
    elev = request.args.get('elev_m', type=float)
    
    # We want timezone aware UTC
    dt = datetime.now(timezone.utc)
    
    data = get_astronomy_data(dt, lat=lat, lon=lon, elev_m=elev)
    return jsonify(data)

@bp.get('/api/astro/for')
def api_astro_for():
    ts = request.args.get('timestamp')
    if not ts:
        return jsonify({"error": "timestamp required"}), 400
    
    # Parsing ISO format properly
    from app.services.astro import parse_iso_utc
    try:
        dt = parse_iso_utc(ts)
    except ValueError:
        return jsonify({"error": "invalid timestamp"}), 400
        
    lat = request.args.get('lat', type=float)
    lon = request.args.get('lon', type=float)
    elev = request.args.get('elev_m', type=float)
    
    data = get_astronomy_data(dt, lat=lat, lon=lon, elev_m=elev)
    return jsonify(data)

@bp.get('/api/astro/calendar')
def api_astro_calendar():
    # Expects ?month=2023-10 or year=2023&month=10
    now = datetime.now()
    try:
        year = int(request.args.get('year', now.year))
        month = int(request.args.get('month', now.month))
    except ValueError:
        return jsonify({"error": "invalid year/month"}), 400
    
    # Trigger calculation if needed
    ensure_events_for_month(year, month)
    
    # Fetch events
    rows = query_db(
        "SELECT * FROM astro_events WHERE year = ? AND month = ? ORDER BY event_date", 
        (year, month)
    )
    events = [dict(r) for r in rows]
    
    # Process events for calendar (Stars)
    dates = {}
    moon_apsides = {}
    ingress_events = {}
    
    for r in events:
        d_str = r['event_date'].split('T')[0]
        body = r['body']
        typ = r['event_type']
        details = r['details']
        
        if typ == 'ingress':
            if d_str not in ingress_events: ingress_events[d_str] = []
            ingress_events[d_str].append({"body": body, "sign": details, "time": r['event_date']})
            continue

        # Moon apsides (Perigee/Apogee)
        if body == 'moon' and typ in ['perigee', 'apogee']:
            if d_str not in moon_apsides: moon_apsides[d_str] = []
            moon_apsides[d_str].append(typ)
        else:
            if d_str not in dates: dates[d_str] = []
            if typ == 'season':
                dates[d_str].append(details)
            else:
                label = f"{body.title()} {typ.title()}"
                dates[d_str].append(label)
            
    # Fetch Moon Phases
    from app.services.astro import get_moon_phases
    moon_phases = get_moon_phases(year, month)
    
    return jsonify({
        "year": year, 
        "month": month,
        "events": events,
        "dates": dates,
        "ingress": ingress_events,
        "moon": {
            "phases": moon_phases,
            "apsides": moon_apsides
        }
    })

@bp.get('/api/astro/details')
def api_astro_details():
    body_name = request.args.get('body')
    ts_str = request.args.get('timestamp') # Optional
    
    if not body_name:
        return jsonify({"error": "body required"}), 400
        
    # We need to know the current timestamp to calculate positions.
    # Use ts_str if provided, else now.
    target_dt = datetime.now(timezone.utc)
    if ts_str:
        try:
             # minimalist parse or use the service helper if imported
             # for safety, trying minimalist ISO
             target_dt = datetime.fromisoformat(ts_str.replace('Z', '+00:00'))
        except:
             pass
    
    # Fetch events dynamically using the new robust search
    from app.services.astro import find_next_prev_events, get_astronomy_data
    
    data = get_astronomy_data(target_dt)
    
    all_events = data.get('body_events', {})
    my_events = all_events.get(body_name, {})
    next_evt = my_events.get('next')
    prev_evt = my_events.get('prev')
    
    longs = data.get('longitudes_deg', {})
    my_lon = longs.get(body_name)
    
    separations = []
    if my_lon is not None:
        for other, l2 in longs.items():
            if other == body_name: continue
            
            diff = abs(my_lon - l2)
            if diff > 180: diff = 360 - diff
            
            # Check aspect?
            aspect_name = ""
            # Simple orb check
            found_aspect = None
            orb = 3.0
            targets = {0:'Conjunction', 60:'Sextile', 90:'Square', 120:'Trine', 180:'Opposition'}
            for angle, name in targets.items():
                if abs(diff - angle) <= orb:
                    found_aspect = name
                    break
            
            separations.append({
                "body": other,
                "degrees": diff,
                "aspect": found_aspect
            })
            
    # Sort separations by degrees? or by name?
    separations.sort(key=lambda x: x['degrees'])
    
    return jsonify({
        "body": body_name,
        "next_event": next_evt,
        "prev_event": prev_evt,
        "current_longitude": my_lon,
        "separations": separations
    })
