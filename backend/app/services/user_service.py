"""
User Service
------------
Provides helper functions for CRUD (Create, Read, Update, Delete) 
operations on User records in the database.
"""

from sqlalchemy.orm import Session
from ..models.user import User
from ..schemas.user import UserCreate, UserUpdate
from ..core.security import get_password_hash

def get_user_by_email(db: Session, email: str):
    """Fetches a single user record based on their unique email address."""
    return db.query(User).filter(User.email == email).first()

def get_user_by_id(db: Session, user_id: str):
    """Fetches a single user record based on their unique database ID."""
    return db.query(User).filter(User.user_id == user_id).first()

def get_users(db: Session, skip: int = 0, limit: int = 100):
    """Fetches a list of users with pagination support (skip and limit)."""
    return db.query(User).offset(skip).limit(limit).all()

def create_user(db: Session, user_in: UserCreate):
    """
    Creates a new user record. 
    It hashes the plain-text password before saving it to ensure security.
    """
    hashed_password = get_password_hash(user_in.password)
    db_user = User(
        email=user_in.email,
        full_name=user_in.full_name,
        hashed_password=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def update_user(db: Session, db_user: User, user_in: UserUpdate):
    """
    Updates an existing user's information.
    If a new password is provided, it is hashed before updating.
    """
    update_data = user_in.model_dump(exclude_unset=True)
    if "password" in update_data:
        update_data["hashed_password"] = get_password_hash(update_data.pop("password"))
    
    # Dynamically update the user object fields
    for field, value in update_data.items():
        setattr(db_user, field, value)
    
    db.commit()
    db.refresh(db_user)
    return db_user

def delete_user(db: Session, db_user: User):
    """Permanently removes a user record from the database."""
    db.delete(db_user)
    db.commit()
