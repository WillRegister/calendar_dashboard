from app.services.db import get_db

def add_event(title, description, event_date, event_time=None):
    db = get_db()
    db.execute(
        "INSERT INTO calendar_events (title, description, event_date, event_time) VALUES (?, ?, ?, ?)",
        (title, description, event_date, event_time)
    )
    db.commit()

def get_events(date=None, year=None, month=None):
    db = get_db()
    if date:
        return db.execute("SELECT * FROM calendar_events WHERE event_date = ? ORDER BY event_time ASC", (date,)).fetchall()
    elif year and month is not None:
        # month is 0-indexed in JS, but 1-indexed in date strings usually.
        # Let's assume passed month is 1-indexed for simplicity here or handle both.
        month_str = f"{year}-{str(month).zfill(2)}%"
        return db.execute("SELECT * FROM calendar_events WHERE event_date LIKE ? ORDER BY event_date ASC, event_time ASC", (month_str,)).fetchall()
    return db.execute("SELECT * FROM calendar_events ORDER BY event_date ASC, event_time ASC").fetchall()

def delete_event(event_id):
    db = get_db()
    db.execute("DELETE FROM calendar_events WHERE id = ?", (event_id,))
    db.commit()
