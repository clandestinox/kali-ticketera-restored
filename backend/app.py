from flask import Flask
from flask_cors import CORS
from flask_login import LoginManager
from config import Config
from models import db, User 

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Initialize extensions
    db.init_app(app)
    CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)
    
    from flask_migrate import Migrate
    migrate = Migrate(app, db)
    
    login_manager = LoginManager()
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'

    @login_manager.user_loader
    def load_user(user_id):
        return User.query.get(int(user_id))

    # Register Blueprints
    from routes.auth import auth_bp
    from routes.tickets import tickets_bp
    from routes.admin import admin_bp
    from routes.kb import kb_bp
    from routes.bsm import bsm_bp
    from routes.monitoring import monitoring_bp
    from routes.chat import chat_bp
    
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(tickets_bp, url_prefix='/api/tickets')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')
    app.register_blueprint(kb_bp, url_prefix='/api/kb')
    app.register_blueprint(bsm_bp, url_prefix='/api/bsm')
    app.register_blueprint(monitoring_bp, url_prefix='/api/monitoring')
    app.register_blueprint(chat_bp, url_prefix='/api/chat')

    import time
    from sqlalchemy.exc import OperationalError

    with app.app_context():
        max_retries = 10
        for i in range(max_retries):
            try:
                db.create_all()
                break
            except OperationalError:
                if i == max_retries - 1:
                    raise
                print(f"Database not ready... retrying in 2 seconds ({i+1}/{max_retries})")
                time.sleep(2)

        # Auto-seed admin user
        from werkzeug.security import generate_password_hash
        try:
            if not User.query.filter_by(username='djeldres').first():
                admin = User(
                    username='djeldres',
                    password=generate_password_hash('dj3ldr3s'),
                    role='admin',
                    email='admin@unifix.cl'
                )
                db.session.add(admin)
                db.session.commit()
                print("Admin user 'djeldres' created.")
        except Exception as e:
            print(f"Error seeding admin user: {e}")

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(host='0.0.0.0', port=5000, debug=False)
