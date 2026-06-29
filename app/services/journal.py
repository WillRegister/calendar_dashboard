import json
from datetime import datetime, timezone
from app.services.db import get_db, query_db

def _normalize_entry(row: dict) -> dict:
    # Converting SQLite row to dictionary-like structure compatible with frontend
    astro_raw = row.get("astro")
    astro = None
    if astro_raw:
        try:
            astro = json.loads(astro_raw)
        except:
            astro = None
            
    return {
        "id": row.get("id"),
        "date": row.get("entry_date"),
        "time": row.get("entry_time"),
        "mood": row.get("mood"),
        "notes": row.get("notes"),
        "timestamp": row.get("timestamp"),
        "astro": astro
    }

def load_journal_entries():
    rows = query_db("SELECT * FROM journal_entries ORDER BY entry_date DESC, entry_time DESC")
    return [_normalize_entry(dict(r)) for r in rows]

def append_entry(entry_data):
    db = get_db()
    
    # Pre-normalization to match DB schema
    ts = entry_data.get("timestamp") or datetime.now(timezone.utc).isoformat()
    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    
    entry_date = entry_data.get("date") or dt.strftime("%Y-%m-%d")
    entry_time = entry_data.get("time") or dt.strftime("%H:%M")
    
    astro_json = json.dumps(entry_data.get("astro")) if entry_data.get("astro") else None

    cur = db.execute("""
        INSERT INTO journal_entries (notes, mood, entry_date, entry_time, timestamp, astro)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (
        entry_data.get("notes"),
        entry_data.get("mood"),
        entry_date,
        entry_time,
        ts,
        astro_json
    ))
    db.commit()
    
    # Return with ID
    res = dict(entry_data)
    res["id"] = cur.lastrowid
    res["date"] = entry_date
    res["time"] = entry_time
    return res
