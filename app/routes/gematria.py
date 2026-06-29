from flask import Blueprint, render_template, request, jsonify
from app.services.db import get_db, query_db, init_db
from app.services.text import get_simple_pos, get_tense, pos_tag, word_tokenize
from app.services.gematria import calculate_all_ciphers, clean_text, CIPHER_MAP_DB, english_ordinal_value

try:
    from wordfreq import zipf_frequency
except ImportError:
    zipf_frequency = None

bp = Blueprint('gematria', __name__)

@bp.route('/gematria')
def gematria_page():
    return render_template('gematria.html')

@bp.post('/api/phrases')
def api_add_phrase():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    if not text:
        return jsonify({"error": "text is required"}), 400
    
    # Calculate all values
    result = calculate_all_ciphers(text)
    if not result:
        return jsonify({"error": "no letters in text"}), 400
    
    # Calculate POS/Tense
    pos_val = ''
    tense_val = ''
    try:
        tokens = word_tokenize(text)
        if tokens:
            # Tag first significant word? Or just first token?
            tagged = pos_tag(tokens)
            # Find first alphanumeric
            for word, tag in tagged:
                if any(c.isalnum() for c in word):
                    pos_val = get_simple_pos(tag)
                    tense_val = get_tense(tag)
                    break
    except Exception as e:
        print(f"POS Tag Error: {e}")

    # Ensure DB is ready (lazy init)
    db = get_db()
    try:
        cur = db.cursor()
        # UPSERT logic
        cur.execute(
            """
            INSERT INTO words(
                text, cleaned, value,
                val_extended, val_reverse_extended, val_reverse_ordinal, val_reverse_reduction, val_primes, val_reduction, val_septenary,
                pos, tense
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
            """,
            (
                result["text"], result["cleaned"], result["value"],
                result["val_extended"], result["val_reverse_extended"], 
                result["val_reverse_ordinal"], result["val_reverse_reduction"], result["val_primes"], result["val_reduction"], result["val_septenary"],
                pos_val, tense_val
            )
        )
        db.commit()
        
        # Fetch back ID
        row = query_db("SELECT id FROM words WHERE cleaned = ?", (result["cleaned"],), one=True)
        return jsonify({
            "status": "saved",
            "id": row['id'] if row else None,
            **result
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@bp.get('/api/matches')
def api_matches():
    text = (request.args.get("text") or "").strip()
    value_arg = (request.args.get("value") or "").strip()
    ciphers_arg = (request.args.get("ciphers") or "").strip()
    limit_arg = (request.args.get("limit", "all") or "all").strip()

    limit = 5000
    if limit_arg.lower() != "all":
        try:
            limit = max(1, int(limit_arg))
        except:
            pass

    requested_ciphers = [c.strip() for c in ciphers_arg.split(",") if c.strip()]
    
    # Modes
    mode = "text"
    query_val = None
    
    if value_arg.isdigit():
        mode = "value"
        query_val = int(value_arg)
    
    results = []

    if mode == "value":
        search_cols = []
        if requested_ciphers:
            for c in requested_ciphers:
                if c in CIPHER_MAP_DB:
                    search_cols.append(CIPHER_MAP_DB[c])
        else:
            search_cols = list(CIPHER_MAP_DB.values())

        if not search_cols:
            search_cols = ["value"]

        clauses = [f"{col} = ?" for col in search_cols]
        where_clause = " OR ".join(clauses)
        params = [query_val] * len(search_cols)
        
        sql = f"SELECT * FROM words WHERE {where_clause} ORDER BY text LIMIT ?"
        rows = query_db(sql, params + [limit if limit else 500])
        
        for r in rows:
            matched = []
            for cipher_key, col_name in CIPHER_MAP_DB.items():
                if requested_ciphers and cipher_key not in requested_ciphers:
                    continue
                if col_name in r.keys() and r[col_name] == query_val:
                    matched.append(cipher_key)
            
            item = {
                "text": r["text"],
                "value": r["value"],
                "pos": r["pos"],
                "tense": r["tense"],
                "freq": 0,
                "matched_ciphers": matched
            }
            for col in CIPHER_MAP_DB.values():
                item[col] = r[col]
            results.append(item)

    else:
        # Text mode
        if not text:
            return jsonify({"matches": [], "query": {"mode": "text"}}), 200
        
        full_results = calculate_all_ciphers(text)
        if not full_results: 
            return jsonify({"matches": [], "query": {"mode": "text"}}), 200
            
        search_params = []
        if requested_ciphers:
            for c in requested_ciphers:
                col = CIPHER_MAP_DB.get(c)
                if col and col in full_results:
                    search_params.append((col, full_results[col]))
        else:
            search_params = [("value", full_results["value"])]

        if not search_params:
            search_params = [("value", full_results["value"])]

        clauses = [f"{col} = ?" for col, val in search_params]
        params = [val for col, val in search_params]
        where_clause = " OR ".join(clauses)
        
        sql = f"SELECT * FROM words WHERE {where_clause} ORDER BY text LIMIT ?"
        rows = query_db(sql, params + [limit or 500])
        
        for r in rows:
            matched = []
            for c_key, c_val in search_params:
                if r[c_key] == c_val:
                    # Find all cipher keys mapping to this column
                    for k, v in CIPHER_MAP_DB.items():
                        if v == c_key:
                             # Only add if it was requested
                             if not requested_ciphers or k in requested_ciphers:
                                 matched.append(k)
            
            item = {
                "text": r["text"],
                "value": r["value"],
                "pos": r["pos"],
                "tense": r["tense"],
                "freq": 0,
                "matched_ciphers": list(set(matched))
            }
            for col in CIPHER_MAP_DB.values():
                item[col] = r[col]
            results.append(item)

    # Enhance with Frequency
    if zipf_frequency:
        for item in results:
            try:
                item["freq"] = zipf_frequency(item["text"], 'en')
            except:
                pass

    # Sort results
    sort_mode = request.args.get("sort", "alpha").strip()
    if sort_mode == "popularity":
        results.sort(key=lambda x: x["freq"], reverse=True)
    elif sort_mode == "alpha":
        results.sort(key=lambda x: x["text"])

    return jsonify({
        "matches": results,
        "query": {
            "mode": mode,
            "value": query_val,
            "text": text,
            "ciphers": requested_ciphers
        }
    })
