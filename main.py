from flask import Flask, jsonify, request, send_from_directory
import json
import os
from datetime import datetime

app = Flask(__name__, static_folder='.')

DATA_FILE = 'numbers_data.json'

def load_numbers():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, 'r') as f:
            return json.load(f)
    return []

def save_numbers(numbers):
    with open(DATA_FILE, 'w') as f:
        json.dump(numbers, f)

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory('.', filename)

@app.route('/api/numbers', methods=['GET'])
def get_numbers():
    return jsonify(load_numbers())

@app.route('/api/numbers', methods=['POST'])
def add_number():
    data = request.json
    numbers = load_numbers()
    
    new_entry = {
        'id': data.get('id', str(datetime.now().timestamp())),
        'value': data['value'],
        'timestamp': data.get('timestamp', datetime.now().isoformat()),
        'synced': True
    }
    
    numbers.append(new_entry)
    save_numbers(numbers)
    
    return jsonify(new_entry)

@app.route('/api/sync', methods=['POST'])
def sync_numbers():
    data = request.json
    local_numbers = data.get('numbers', [])
    
    server_numbers = load_numbers()
    
    merged = {num['id']: num for num in server_numbers}
    
    for num in local_numbers:
        if num['id'] not in merged or num['timestamp'] > merged[num['id']]['timestamp']:
            num['synced'] = True
            merged[num['id']] = num
    
    final_numbers = list(merged.values())
    save_numbers(final_numbers)
    
    return jsonify(final_numbers)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)