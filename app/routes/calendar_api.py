from flask import Blueprint, request, jsonify
from app.services.calendar_events import add_event, get_events, delete_event

bp = Blueprint('calendar_api', __name__)

@bp.get('/api/calendar/events')
def api_get_events():
    date = request.args.get('date')
    year = request.args.get('year')
    month = request.args.get('month')
    
    events = get_events(date=date, year=year, month=month)
    return jsonify([dict(e) for e in events])

@bp.post('/api/calendar/events')
def api_add_event():
    data = request.get_json()
    title = data.get('title')
    description = data.get('description')
    event_date = data.get('event_date')
    event_time = data.get('event_time')
    
    if not title or not event_date:
        return jsonify({"error": "Title and date are required"}), 400
        
    add_event(title, description, event_date, event_time)
    return jsonify({"status": "success"}), 201

@bp.delete('/api/calendar/events/<int:event_id>')
def api_delete_event(event_id):
    delete_event(event_id)
    return jsonify({"status": "success"})
