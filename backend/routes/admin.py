from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash
from flask_login import login_required, current_user
from models import db, Category, CannedResponse, User, Ticket, Article, KBCategory, Settings

admin_bp = Blueprint('admin', __name__)

def admin_required(func):
    """Decorator to require admin role"""
    def wrapper(*args, **kwargs):
        if not current_user.is_authenticated or current_user.role != 'admin':
            return jsonify({'message': 'Admin access required'}), 403
        return func(*args, **kwargs)
    wrapper.__name__ = func.__name__
    return login_required(wrapper)

# --- Categories ---
@admin_bp.route('/categories', methods=['GET'])
@login_required
def get_categories():
    cats = Category.query.order_by(Category.priority).all()
    return jsonify([{'id': c.id, 'name': c.name, 'priority': c.priority} for c in cats])

@admin_bp.route('/categories', methods=['POST'])
@admin_required
def create_category():
    data = request.get_json()
    if not data.get('name'):
        return jsonify({'message': 'Name required'}), 400
    
    cat = Category(name=data['name'], priority=data.get('priority', 0))
    db.session.add(cat)
    db.session.commit()
    return jsonify({'message': 'Category created', 'id': cat.id}), 201

# --- Users ---
@admin_bp.route('/users', methods=['GET'])
@admin_required
def get_users():
    users = User.query.all()
    return jsonify([{'id': u.id, 'username': u.username, 'email': u.email, 'role': u.role} for u in users])

@admin_bp.route('/users', methods=['POST'])
@admin_required
def create_user():
    data = request.get_json()
    if not data.get('username') or not data.get('password'):
        return jsonify({'message': 'Username and password required'}), 400
        
    if User.query.filter_by(username=data['username']).first():
        return jsonify({'message': 'Username already exists'}), 400

    user = User(
        username=data['username'],
        password=generate_password_hash(data['password']),
        email=data.get('email'),
        role=data.get('role', 'user')
    )
    db.session.add(user)
    db.session.commit()
    return jsonify({'message': 'User created', 'id': user.id}), 201

@admin_bp.route('/users/<int:user_id>', methods=['DELETE'])
@admin_required
def delete_user(user_id):
    user = User.query.get_or_404(user_id)
    if user.id == current_user.id:
        return jsonify({'message': 'Cannot delete yourself'}), 400
        
    db.session.delete(user)
    db.session.commit()
    return jsonify({'message': 'User deleted'}), 200

# --- Canned Responses ---
@admin_bp.route('/canned', methods=['GET'])
@login_required
def get_canned():
    responses = CannedResponse.query.all()
    return jsonify([{'id': r.id, 'title': r.title, 'message': r.message} for r in responses])

@admin_bp.route('/canned', methods=['POST'])
@admin_required
def create_canned():
    data = request.get_json()
    if not data.get('title') or not data.get('message'):
        return jsonify({'message': 'Title and message required'}), 400
    
    canned = CannedResponse(title=data['title'], message=data['message'])
    db.session.add(canned)
    db.session.commit()
    return jsonify({'message': 'Canned response created', 'id': canned.id}), 201

# --- Reports (Basic Stats) ---
@admin_bp.route('/stats', methods=['GET'])
@admin_required
def get_stats():
    # Fetch all ticket statuses to aggregate them in memory
    all_tickets = Ticket.query.all()
    
    total = len(all_tickets)
    open_count = 0
    in_progress = 0
    resolved = 0
    closed = 0
    other = 0
    
    for t in all_tickets:
        status = (t.status or '').lower()
        if status in ['open', 'abierto']:
            open_count += 1
        elif status in ['in progress', 'en progreso']:
            in_progress += 1
        elif status in ['resolved', 'resuelto']:
            resolved += 1
        elif status in ['closed', 'cerrado']:
            closed += 1
        else:
            other += 1
            
    return jsonify({
        'total': total,
        'open': open_count,
        'in_progress': in_progress,
        'resolved': resolved,
        'closed': closed,
        'other': other
    })

# --- Settings ---
@admin_bp.route('/settings', methods=['GET'])
@admin_required
def get_settings():
    settings = Settings.query.first()
    if not settings:
        return jsonify({})
    
    return jsonify({
        'smtp_server': settings.smtp_server,
        'smtp_port': settings.smtp_port,
        'smtp_user': settings.smtp_user,
        # Don't return password for security
        'smtp_encryption': settings.smtp_encryption,
        'telegram_token': settings.telegram_token,
        'telegram_chat_id': settings.telegram_chat_id
    })

@admin_bp.route('/settings', methods=['POST'])
@admin_required
def update_settings():
    data = request.get_json()
    settings = Settings.query.first()
    if not settings:
        settings = Settings()
        db.session.add(settings)
    
    settings.smtp_server = data.get('smtp_server')
    settings.smtp_port = data.get('smtp_port')
    settings.smtp_user = data.get('smtp_user')
    if data.get('smtp_password'): # Only update if provided
        settings.smtp_password = data.get('smtp_password')
    settings.smtp_encryption = data.get('smtp_encryption')
    
    settings.telegram_token = data.get('telegram_token')
    settings.telegram_chat_id = data.get('telegram_chat_id')
    
    db.session.commit()
    return jsonify({'message': 'Settings updated'}), 200
