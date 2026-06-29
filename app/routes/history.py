from flask import Blueprint, request, jsonify
from app.services.history_service import get_history_data

bp = Blueprint('history', __name__)

@bp.route('/api/external/history')
def history_api():
    date_arg = request.args.get('date') # YYYY-MM-DD
    if not date_arg:
        return jsonify({"error": "date required"}), 400
        
    try:
        parts = date_arg.split('-')
        if len(parts) != 3:
            return jsonify({"error": "invalid date format"}), 400
            
        month = int(parts[1])
        day = int(parts[2])
        
        data = get_history_data(month, day, date_arg)
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
