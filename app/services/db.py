import sqlite3
import os
from flask import current_app, g

def get_db():
    if 'db' not in g:
        db_path = current_app.config['DB_PATH']
        os.makedirs(os.path.dirname(db_path), exist_ok=True)
        g.db = sqlite3.connect(db_path)
        g.db.row_factory = sqlite3.Row
    return g.db

def close_db(e=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()

def init_db():
    db = get_db()
    
    # 1. Ensure table exists
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS words (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            cleaned TEXT NOT NULL,
            value INTEGER NOT NULL,
            val_extended INTEGER DEFAULT 0,
            val_reverse_extended INTEGER DEFAULT 0,
            val_reverse_ordinal INTEGER DEFAULT 0,
            val_reverse_reduction INTEGER DEFAULT 0,
            val_primes INTEGER DEFAULT 0,
            val_reduction INTEGER DEFAULT 0,
            val_septenary INTEGER DEFAULT 0,
            pos TEXT DEFAULT '',
            tense TEXT DEFAULT '',
            added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(cleaned)
        );
        """
    )
    
    # 2. Add columns if missing (simplistic migration)
    new_cols = [
        ("val_extended", "INTEGER DEFAULT 0"),
        ("val_reverse_extended", "INTEGER DEFAULT 0"),
        ("val_reverse_ordinal", "INTEGER DEFAULT 0"),
        ("val_reverse_reduction", "INTEGER DEFAULT 0"),
        ("val_primes", "INTEGER DEFAULT 0"),
        ("val_reduction", "INTEGER DEFAULT 0"),
        ("val_septenary", "INTEGER DEFAULT 0"),
        ("pos", "TEXT DEFAULT ''"),
        ("tense", "TEXT DEFAULT ''"),
    ]
    for col_name, col_type in new_cols:
        try:
            db.execute(f"ALTER TABLE words ADD COLUMN {col_name} {col_type}")
        except Exception:
            pass # Column exists

    # 3. Indexes
    for col in ["value", "val_extended", "val_reverse_extended", "val_reverse_ordinal", "val_reverse_reduction", "val_primes", "val_reduction", "val_septenary", "pos", "tense"]:
        db.execute(f"CREATE INDEX IF NOT EXISTS idx_words_{col} ON words({col});")
    
    # 4. Astronomy Cache Tables
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS astro_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_date TEXT NOT NULL,
            body TEXT NOT NULL,
            event_type TEXT NOT NULL,
            details TEXT,
            year INTEGER,
            month INTEGER
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_astro_date_body ON astro_events(event_date, body);")
    db.execute("CREATE INDEX IF NOT EXISTS idx_astro_month ON astro_events(year, month);")

    db.execute(
        """
        CREATE TABLE IF NOT EXISTS astro_cache_log (
            year INTEGER NOT NULL,
            month INTEGER NOT NULL,
            calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (year, month)
        );
        """
    )

    # 5. History API Cache
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS history_cache (
            date_key TEXT PRIMARY KEY,
            data TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    # 6. News API Cache & Persistent Article Storage
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS news_articles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            url TEXT UNIQUE NOT NULL,
            published_at TIMESTAMP,
            source TEXT,
            snippet TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_news_published ON news_articles(published_at);")
    db.execute("CREATE INDEX IF NOT EXISTS idx_news_title ON news_articles(title);")

    db.execute(
        """
        CREATE TABLE IF NOT EXISTS news_cache (
            cache_key TEXT PRIMARY KEY,
            data TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    # 7. Research Articles
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS research_articles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            url TEXT UNIQUE NOT NULL,
            authors TEXT,
            summary TEXT,
            published_at TIMESTAMP,
            category TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_research_published ON research_articles(published_at);")

    # 8. Journal Entries
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS journal_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            notes TEXT NOT NULL,
            mood INTEGER,
            entry_date TEXT,
            entry_time TEXT,
            timestamp TIMESTAMP,
            astro TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_journal_date ON journal_entries(entry_date);")

    # 9. AI Chat Sessions
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS chat_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id);")

    # 10. Bible Verses
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS bible_verses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_number INTEGER NOT NULL,
            book_name TEXT NOT NULL,
            chapter INTEGER NOT NULL,
            verse INTEGER NOT NULL,
            text TEXT NOT NULL,
            gematria_data TEXT,
            verse_gematria INTEGER,
            start_pos INTEGER,
            end_pos INTEGER,
            start_deg REAL,
            end_deg REAL,
            start_time REAL,
            end_time REAL
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_bible_deg ON bible_verses(start_deg, end_deg);")
    db.execute("CREATE INDEX IF NOT EXISTS idx_bible_time ON bible_verses(start_time, end_time);")
    db.execute("CREATE INDEX IF NOT EXISTS idx_bible_ref ON bible_verses(book_name, chapter, verse);")

    # 11. Bible Word Statistics
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS bible_word_stats (
            word TEXT PRIMARY KEY,
            count INTEGER DEFAULT 1,
            value INTEGER,
            val_extended INTEGER,
            val_reverse_extended INTEGER,
            val_reverse_ordinal INTEGER,
            val_reverse_reduction INTEGER,
            val_primes INTEGER,
            val_reduction INTEGER,
            val_septenary INTEGER,
            is_stop_word BOOLEAN DEFAULT 0
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_bible_word_count ON bible_word_stats(count);")
    db.execute("CREATE INDEX IF NOT EXISTS idx_bible_word_val ON bible_word_stats(value);")

    # 12. Calendar Events
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS calendar_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            event_date TEXT NOT NULL,
            event_time TEXT,
            session_id INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    db.execute("CREATE INDEX IF NOT EXISTS idx_calendar_event_date ON calendar_events(event_date);")

    # Migration for session_id if needed
    try:
        db.execute("ALTER TABLE calendar_events ADD COLUMN session_id INTEGER")
    except Exception:
        pass

    # 13. Saved Sessions
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS saved_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    db.execute(
        """
        CREATE TABLE IF NOT EXISTS session_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            cleaned TEXT,
            ordinal_val INTEGER,
            FOREIGN KEY (session_id) REFERENCES saved_sessions(id) ON DELETE CASCADE
        );
        """
    )

    db.commit()

def query_db(query, args=(), one=False):
    cur = get_db().execute(query, args)
    rv = cur.fetchall()
    cur.close()
    return (rv[0] if rv else None) if one else rv
