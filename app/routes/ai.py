from flask import Blueprint, request, jsonify, render_template
from app.services.gemini_service import gemini_service
from app.services.text import analyze_text
import re

bp = Blueprint('ai', __name__)

@bp.post('/api/ai/chat')
def chat():
    from app.services.db import get_db
    data = request.get_json(silent=True) or {}
    message = data.get('message', '')
    session_id = data.get('session_id')
    history = data.get('history', [])
    
    if not message:
        return jsonify({'error': 'Message required'}), 400

    # 1. Get AI response
    response_text = gemini_service.chat(message, history)
    
    # 2. Persist to DB if session exists
    if session_id:
        db = get_db()
        # Save user message
        db.execute("INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)", (session_id, 'user', message))
        # Save model response
        db.execute("INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)", (session_id, 'model', response_text))
        # Update updated_at
        db.execute("UPDATE chat_sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (session_id,))
        db.commit()

    return jsonify({'response': response_text})

@bp.get('/api/ai/sessions')
def list_sessions():
    from app.services.db import query_db
    rows = query_db("SELECT * FROM chat_sessions ORDER BY updated_at DESC")
    return jsonify([dict(r) for r in rows])

@bp.post('/api/ai/sessions')
def create_session():
    from app.services.db import get_db
    data = request.get_json(silent=True) or {}
    title = data.get('title', 'New Conversion')
    db = get_db()
    cur = db.execute("INSERT INTO chat_sessions (title) VALUES (?)", (title,))
    db.commit()
    return jsonify({"id": cur.lastrowid, "title": title})

@bp.get('/api/ai/sessions/<int:session_id>')
def get_session(session_id):
    from app.services.db import query_db
    session = query_db("SELECT * FROM chat_sessions WHERE id = ?", (session_id,), one=True)
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    messages = query_db("SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY id ASC", (session_id,))
    # Format for frontend
    history = [{"role": m['role'], "parts": [m['content']]} for m in messages]
    
    return jsonify({
        "id": session_id,
        "title": session['title'],
        "history": history
    })

@bp.get('/api/ai/day-bundle')
def api_day_bundle():
    date_str = request.args.get('date')
    if not date_str:
        from datetime import datetime
        date_str = datetime.now().strftime("%Y-%m-%d")
    
    from app.services.data_bundle import get_day_bundle
    bundle = get_day_bundle(date_str)
    return jsonify(bundle)

@bp.get('/ai')
def generator_page():
    return render_template('generator.html')

@bp.post('/api/ai/generate')
def generate():
    data = request.get_json(silent=True) or {}
    target_value = data.get('target', 0)
    intent = data.get('intent', 'general')
    pos_filter = data.get('pos', '')
    tense_filter = data.get('tense', '')
    
    from app.services.db import query_db
    import random

    # 1. Try to find direct word matches first
    sql = "SELECT text, pos, tense, value, val_reduction, val_reverse_ordinal FROM words WHERE value = ?"
    params = [target_value]
    if pos_filter:
        sql += " AND pos = ?"
        params.append(pos_filter)
    if tense_filter:
        sql += " AND tense = ?"
        params.append(tense_filter)
    
    sql += " ORDER BY RANDOM() LIMIT 25"
    db_matches = query_db(sql, params)
    
    candidates = []
    for r in db_matches:
        candidates.append({
            "text": r['text'],
            "pos": r['pos'],
            "tense": r['tense'],
            "gematria": {
                "value": r['value'],
                "val_reduction": r['val_reduction'],
                "val_reverse_ordinal": r['val_reverse_ordinal']
            }
        })

    # 2. If no direct matches and no specific filters, or if target is large, try combinations
    if len(candidates) < 5 and not pos_filter and not tense_filter and target_value > 30:
        for _ in range(10):
            split = random.randint(min(15, target_value-5), max(15, target_value-15))
            rem = target_value - split
            if rem <= 0: continue
            
            p1_rows = query_db("SELECT text, value, val_reduction, pos, tense FROM words WHERE value = ? ORDER BY RANDOM() LIMIT 2", (split,))
            p2_rows = query_db("SELECT text, value, val_reduction, pos, tense FROM words WHERE value = ? ORDER BY RANDOM() LIMIT 2", (rem,))
            
            for r1 in p1_rows:
                for r2 in p2_rows:
                    phrase = f"{r1['text']} {r2['text']}"
                    candidates.append({
                        "text": phrase,
                        "pos": "PHRASE",
                        "tense": f"{r1['pos']}+{r2['pos']}",
                        "gematria": {
                            "value": r1['value'] + r2['value'],
                            "val_reduction": r1['val_reduction'] + r2['val_reduction'],
                        }
                    })

    # 3. Use Gemini to "Select and Refine" if we have too many or want better quality
    if candidates and intent != 'general':
        pool = candidates[:30]
        word_list = [c['text'] for c in pool]
        
        prompt = (
            f"I have these words/phrases with Ordinal Gematria summing to {target_value}: {', '.join(word_list)}. "
            f"Select the top 10 that best fit the theme '{intent}'. "
            "Return just the selected items, comma separated. No extra text."
        )
        try:
            raw_ai = gemini_service.generate_with_intent(prompt)
            filtered_texts = [w.strip() for w in raw_ai.split(',')]
            candidates = [c for c in candidates if c['text'] in filtered_texts or any(ft in c['text'] for ft in filtered_texts)]
        except:
            pass

    return jsonify({
        'candidates': candidates[:20]
    })
