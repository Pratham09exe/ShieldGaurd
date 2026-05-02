"""
Authentication Router
---------------------
Handles user registration, login, and user profile management.
It supports both a real database and a 'mock store' for prototype robustness.
"""

from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session
from typing import List
import logging

from ..schemas.user import UserCreate, UserLogin, Token, UserResponse, UserUpdate
from ..core.security import verify_password, create_access_token, get_current_user
from ..core.database import get_db
from ..services import user_service
from ..core.mock_store import store

# Configure logger to track authentication events
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", response_model=Token)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """
    Registers a new user. 
    It checks for existing emails in both the mock store and the database.
    Upon success, it generates a JWT access token.
    """
    logger.info(f"Attempting to register user: {user_in.email}")
    
    # Check mock store first (for rapid prototyping/offline testing)
    if store.get_user_by_email(user_in.email):
        logger.warning(f"Registration failed: Email {user_in.email} already exists in mock store")
        raise HTTPException(status_code=400, detail="Email already registered")

    try:
        # Check the primary database
        db_user = user_service.get_user_by_email(db, email=user_in.email)
        if db_user:
            raise HTTPException(status_code=400, detail="Email already registered")
        
        # Create user in DB and generate token
        new_user = user_service.create_user(db, user_in=user_in)
        access_token = create_access_token(subject=new_user.user_id)
        
        # Sync the new user to the mock store for consistency across sessions
        store.create_user(new_user.email, new_user.full_name, user_in.password)

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": new_user
        }
    except Exception as e:
        logger.error(f"DB Error or fallback: {e}")
        # Fallback to creating user in mock store if DB fails
        new_user = store.create_user(user_in.email, user_in.full_name, user_in.password)
        access_token = create_access_token(subject=new_user["user_id"])

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "user_id": new_user["user_id"],
                "email": new_user["email"],
                "full_name": new_user["full_name"]
            }
        }

@router.post("/login", response_model=Token)
def login(user_data: UserLogin, db: Session = Depends(get_db)):
    """
    Authenticates a user.
    Checks credentials against the mock store first, then the database.
    Returns a JWT token and user profile on success.
    """
    logger.info(f"Login attempt for: {user_data.email}")
    
    # Attempt login via mock store
    mock_user = store.get_user_by_email(user_data.email)
    if mock_user and mock_user["password"] == user_data.password:
        access_token = create_access_token(subject=mock_user["user_id"])
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": mock_user
        }

    try:
        # Attempt login via primary database
        db_user = user_service.get_user_by_email(db, email=user_data.email)
        if db_user and verify_password(user_data.password, db_user.hashed_password):
            access_token = create_access_token(subject=db_user.user_id)
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "user": db_user
            }
    except Exception as e:
        logger.error(f"DB login error: {e}")

    raise HTTPException(status_code=400, detail="Incorrect email or password")

@router.get("/users", response_model=List[UserResponse])
def read_users(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user_id: str = Depends(get_current_user)):
    """Fetches a list of all registered users (useful for admin/debugging)."""
    try:
        return user_service.get_users(db, skip=skip, limit=limit)
    except Exception as e:
        logger.error(f"Error fetching users: {e}")
        return []

@router.get("/users/{user_id}", response_model=UserResponse)
def read_user(user_id: str, db: Session = Depends(get_db), current_user_id: str = Depends(get_current_user)):
    """Fetches detailed profile information for a specific user ID."""
    try:
        db_user = user_service.get_user_by_id(db, user_id=user_id)
        if db_user: return db_user
    except Exception as e:
        logger.error(f"Error fetching user {user_id}: {e}")
        pass
    raise HTTPException(status_code=404, detail="User not found")

@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(user_id: str, user_in: UserUpdate, db: Session = Depends(get_db), current_user_id: str = Depends(get_current_user)):
    """Updates a user's profile information (e.g., name or password)."""
    try:
        db_user = user_service.get_user_by_id(db, user_id=user_id)
        if db_user:
            return user_service.update_user(db, db_user=db_user, user_in=user_in)
    except Exception as e:
        logger.error(f"Error updating user {user_id}: {e}")
        pass
    raise HTTPException(status_code=404, detail="User not found")

@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: str, db: Session = Depends(get_db), current_user_id: str = Depends(get_current_user)):
    """Permanently deletes a user from the system."""
    try:
        db_user = user_service.get_user_by_id(db, user_id=user_id)
        if db_user:
            user_service.delete_user(db, db_user=db_user)
            return None
    except Exception as e:
        logger.error(f"Error deleting user {user_id}: {e}")
        pass
    raise HTTPException(status_code=404, detail="User not found")

