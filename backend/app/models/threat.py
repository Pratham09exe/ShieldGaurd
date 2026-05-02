"""
Threat Database Model
---------------------
Defines the structure of the 'threats' table.
"""

from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Threat(Base):
    """Represents a security threat detected by the system."""
    __tablename__ = "threats"

    # Unique identifier for the threat entry
    threat_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Link to the user who owns/was affected by this threat
    user_id = Column(String(36), ForeignKey("users.user_id"), nullable=False)
    
    # Core threat attributes
    # Name/Type of the threat (e.g., 'Heuristic.Suspicious.Filename')
    title = Column(String(255), nullable=False)
    # Detailed explanation of why the file was flagged
    description = Column(Text)
    # Severity level (Low, Medium, High, Critical)
    severity = Column(String(50))
    # Current status (Active, Resolved, Deleted)
    status = Column(String(50), default="Active")
    # Source IP or 'Local System'
    source_ip = Column(String(255))
    # Timestamp of detection (Strictly India Standard Time)
    detected_at = Column(DateTime, default=get_ist)
