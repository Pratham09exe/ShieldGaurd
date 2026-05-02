"""
User Database Model
-------------------
Defines the structure of the 'users' table.
"""

from sqlalchemy import Column, String, DateTime
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class User(Base):
    """Represents a registered user in the ShieldGuard system."""
    __tablename__ = "users"

    # Unique identifier using UUID4
    user_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Unique email used for login
    email = Column(String(255), unique=True, index=True, nullable=False)
    # User's full name for display
    full_name = Column(String(255))
    # Cryptographically hashed password (never stored in plain text)
    hashed_password = Column(String(255), nullable=False)
    # Timestamp of account creation (Strictly India Standard Time)
    created_at = Column(DateTime, default=get_ist)
