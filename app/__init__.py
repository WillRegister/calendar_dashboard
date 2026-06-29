import os
from flask import Flask

def create_app(test_config=None):
    app = Flask(__name__)
    
    # Configuration
    app.config.from_mapping(
        SECRET_KEY='dev',
        DATA_DIR=os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data'),
    )
    app.config['DB_PATH'] = os.path.join(app.config['DATA_DIR'], 'gematria.db')

    if test_config:
        app.config.update(test_config)

    # Ensure instance/data folder exists
    try:
        os.makedirs(app.config['DATA_DIR'])
    except OSError:
        pass

    # Register Blueprints
    from app.routes import main, gematria, journal, astro, news, newspage, history, research, calendar_api, ai, universal_search, session_api
    
    app.register_blueprint(main.bp)
    app.register_blueprint(gematria.bp)
    app.register_blueprint(journal.bp)
    app.register_blueprint(astro.bp)
    app.register_blueprint(news.bp)
    app.register_blueprint(newspage.bp)
    app.register_blueprint(history.bp)
    app.register_blueprint(research.bp)
    app.register_blueprint(calendar_api.bp)
    app.register_blueprint(ai.bp)
    app.register_blueprint(universal_search.search_bp)
    app.register_blueprint(session_api.bp)

    # Load all environment variables from .env
    from dotenv import load_dotenv
    load_dotenv()

    # Register DB CLI commands
    from app.services.db import init_db
    import click
    
    @app.cli.command('init-db')
    def init_db_command():
        init_db()
        click.echo('Initialized the database.')

    @app.cli.command('import-top-words')
    def import_words():
        from app.services.gematria import calculate_all_ciphers
        from app.services.db import get_db
        from app.services.text import analyze_text
        
        candidates = [
            os.path.join(app.config['DATA_DIR'], 'english-words-master', 'words_alpha.txt'),
            os.path.join(app.config['DATA_DIR'], 'google-10000-english-no-swears.txt'),
            os.path.join(app.config['DATA_DIR'], 'words.txt')
        ]
        path = None
        for p in candidates:
            if os.path.exists(p):
                path = p
                break
        
        if not path:
            click.echo("Changes: 0 (No word file found)")
            return

        click.echo(f"Reading from {path}...")
        try:
            with open(path, "r", encoding="utf-8") as f:
                raw_lines = f.readlines()
        except:
             click.echo("Failed to read file.")
             return

        click.echo(f"Found {len(raw_lines)} lines. Processing...")
        
        db = get_db()
        batch = []
        BATCH_SIZE = 1000
        
        for i, line in enumerate(raw_lines):
            w = line.strip()
            if not w: continue
            
            res = calculate_all_ciphers(w)
            if not res: continue

            analysis = analyze_text(w)
            pos_tag = analysis[0].get('pos', '') if analysis else ''
            tense_tag = analysis[0].get('tense', '') if analysis else ''
            
            batch.append((
                res['text'], res['cleaned'], res['value'],
                res['val_extended'], res['val_reverse_extended'], 
                res['val_reverse_ordinal'], res['val_reverse_reduction'], res['val_primes'], res['val_reduction'], res['val_septenary'], pos_tag, tense_tag
            ))
            
            if len(batch) >= BATCH_SIZE:
                db.executemany("""
                    INSERT INTO words(
                        text, cleaned, value,
                        val_extended, val_reverse_extended, val_reverse_ordinal, val_reverse_reduction, val_primes, val_reduction, val_septenary, pos, tense
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(cleaned) DO UPDATE SET
                        val_extended=excluded.val_extended,
                        val_reverse_extended=excluded.val_reverse_extended,
                        val_reverse_ordinal=excluded.val_reverse_ordinal,
                        val_reverse_reduction=excluded.val_reverse_reduction,
                        val_primes=excluded.val_primes,
                        val_reduction=excluded.val_reduction,
                        val_septenary=excluded.val_septenary,
                        pos=excluded.pos,
                        tense=excluded.tense
                """, batch)
                db.commit()
                batch = []
                if i % 10000 == 0:
                    click.echo(f"Processed {i}...")

        if batch:
             db.executemany("""
                INSERT INTO words(
                    text, cleaned, value,
                    val_extended, val_reverse_extended, val_reverse_ordinal, val_reverse_reduction, val_primes, val_reduction, val_septenary, pos, tense
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(cleaned) DO UPDATE SET
                    val_extended=excluded.val_extended,
                    val_reverse_extended=excluded.val_reverse_extended,
                    val_reverse_ordinal=excluded.val_reverse_ordinal,
                    val_reverse_reduction=excluded.val_reverse_reduction,
                    val_primes=excluded.val_primes,
                    val_reduction=excluded.val_reduction,
                    val_septenary=excluded.val_septenary,
                    pos=excluded.pos,
                    tense=excluded.tense
            """, batch)
             db.commit()

        click.echo("Import successful.")
    
    @app.cli.command('recalc-all')
    def recalc_all():
        """Recalculate all ciphers for existing DB words."""
        from app.services.db import get_db
        from app.services.gematria import calculate_all_ciphers
        from app.services.text import analyze_text
        db = get_db()
        rows = db.execute("SELECT text FROM words").fetchall()
        click.echo(f"Recalculating {len(rows)} words...")
        
        batch = []
        for r in rows:
            res = calculate_all_ciphers(r['text'])
            analysis = analyze_text(r['text'])
            pos_tag = analysis[0].get('pos', '') if analysis else ''
            tense_tag = analysis[0].get('tense', '') if analysis else ''

            batch.append((
                res['val_extended'], res['val_reverse_extended'], 
                res['val_reverse_ordinal'], res['val_reverse_reduction'], 
                res['val_primes'], res['val_reduction'], res['val_septenary'], pos_tag, tense_tag, res['cleaned']
            ))
            
            if len(batch) >= 1000:
                db.executemany("""
                    UPDATE words SET
                        val_extended = ?, val_reverse_extended = ?, 
                        val_reverse_ordinal = ?, val_reverse_reduction = ?, 
                        val_primes = ?, val_reduction = ?, val_septenary = ?, pos = ?, tense = ?
                    WHERE cleaned = ?
                """, batch)
                db.commit()
                batch = []

        if batch:
            db.executemany("""
                UPDATE words SET
                    val_extended = ?, val_reverse_extended = ?, 
                    val_reverse_ordinal = ?, val_reverse_reduction = ?, 
                    val_primes = ?, val_reduction = ?, val_septenary = ?, pos = ?, tense = ?
                WHERE cleaned = ?
            """, batch)
            db.commit()
        click.echo("Done.")



    return app
