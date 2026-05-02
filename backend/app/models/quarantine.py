"""
Quarantine Database Model
-------------------------
Defines the structure of the 'quarantine' table.
"""

from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Quarantine(Base):
    """Represents a malicious file isolated in the encrypted vault."""
    __tablename__ = "quarantine"
    
    # Unique identifier for the quarantine record
    quarantine_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Link to the user who owns the system where this file was found
    user_id = Column(String(36), ForeignKey("users.user_id"), nullable=False)
    # Reference to the specific threat record if applicable
    threat_id = Column(String(36), ForeignKey("threats.threat_id"), nullable=True)
    
    # Original metadata
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(1024), nullable=False)
    # Categorization of why it was moved
    threat_type = Column(String(100))
    # Current status (Quarantined, Restored, Deleted)
    status = Column(String(50), default="Quarantined")
    # Timestamp of isolation (Strictly India Standard Time)
    quarantined_at = Column(DateTime, default=get_ist)
