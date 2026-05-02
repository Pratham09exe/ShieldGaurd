"""
Notification Database Model
---------------------------
Stores system alerts and messages for users to provide a persistent audit trail
of security events and system updates.
"""

from sqlalchemy import Column, String, DateTime, Text, Boolean, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Notification(Base):
    """Represents a system alert or user notification."""
    __tablename__ = "notifications"

    # Unique identifier for each notification
    notification_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # The user this notification belongs to
    user_id = Column(String(36), ForeignKey("users.user_id"), index=True, nullable=False)
    # Short heading for the alert
    title = Column(String(255), nullable=False)
    # Read/Unread status
    is_read = Column(Boolean, default=False)
    # Alert level: 'info', 'success', 'warning', 'error'
    type = Column(String(50), default="info")
    # Detailed message or instruction
    message = Column(Text, nullable=False)
    # Timestamp of generation (Strictly India Standard Time)
    created_at = Column(DateTime, default=get_ist)
