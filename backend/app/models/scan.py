"""
Scan Database Model
-------------------
Tracks the lifecycle and metrics of security scans (Deep, Custom, Scheduled).
"""

from sqlalchemy import Column, String, DateTime, Integer, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Scan(Base):
    """Represents a single execution of the security scanner."""
    __tablename__ = "scans"

    # Unique identifier for the scan session
    scan_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # The user who initiated the scan
    user_id = Column(String(36), ForeignKey("users.user_id"), index=True, nullable=False)
    # Type of scan: 'Deep', 'Custom', 'Scheduled'
    scan_type = Column(String(50), nullable=False)
    # Status: 'started', 'completed', 'failed', 'cancelled'
    status = Column(String(50), default="started")
    # Number of files scanned
    scanned_count = Column(Integer, default=0)
    # Number of threats identified
    threats_found = Column(Integer, default=0)
    # Target path for custom scans
    target_path = Column(String(1024))
    # Timestamp when the scan was triggered (Strictly India Standard Time)
    started_at = Column(DateTime, default=get_ist)
    # Timestamp when the scan finished (Strictly India Standard Time)
    completed_at = Column(DateTime)
