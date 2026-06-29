from flask import Blueprint, request, jsonify
from app.services.db import get_db, query_db
from app.services.gematria import clean_text, english_ordinal_value

bp = Blueprint('session_api', __name__)

@bp.post('/api/sessions')
def save_session():
    data = request.json
    name = data.get('name')
    items = data.get('items', []) # List of strings or objects {text: ""}
    event_id = data.get('event_id')

    if not name or not items:
        return jsonify({"error": "Name and items are required"}), 400

    db = get_db()
    try:
        cur = db.cursor()
        # Create session
        cur.execute("INSERT INTO saved_sessions (name) VALUES (?)", (name,))
        session_id = cur.lastrowid

        # Insert items
        for item in items:
            text = item if isinstance(item, str) else item.get('text')
            if not text: continue
            cleaned = clean_text(text)
            ord_val = english_ordinal_value(cleaned) if cleaned else 0
            cur.execute(
                "INSERT INTO session_items (session_id, text, cleaned, ordinal_val) VALUES (?, ?, ?, ?)",
                (session_id, text, cleaned, ord_val)
            )

        # Link to event if provided
        if event_id:
            cur.execute("UPDATE calendar_events SET session_id = ? WHERE id = ?", (session_id, event_id))

        db.commit()
        return jsonify({"status": "success", "session_id": session_id}), 201
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500

@bp.get('/api/sessions')
def list_sessions():
    sessions = query_db("SELECT * FROM saved_sessions ORDER BY created_at DESC")
    return jsonify([dict(s) for s in sessions])

@bp.get('/api/sessions/<int:session_id>')
def get_session(session_id):
    session = query_db("SELECT * FROM saved_sessions WHERE id = ?", (session_id,), one=True)
    if not session:
        return jsonify({"error": "Session not found"}), 404
    
    items = query_db("SELECT * FROM session_items WHERE session_id = ?", (session_id,))
    
    res = dict(session)
    res['items'] = [dict(i) for i in items]
    return jsonify(res)

@bp.delete('/api/sessions/<int:session_id>')
def delete_session(session_id):
    db = get_db()
    try:
        db.execute("DELETE FROM saved_sessions WHERE id = ?", (session_id,))
        db.commit()
        return jsonify({"status": "deleted"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
