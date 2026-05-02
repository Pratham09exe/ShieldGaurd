"""
Report Database Model
---------------------
Defines the structure of the 'reports' table.
"""

from sqlalchemy import Column, String, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Report(Base):
    """Represents a generated security snapshot or audit report."""
    __tablename__ = "reports"

    # Unique identifier for the report
    report_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Link to the specific scan session this report covers
    scan_id = Column(String(36), ForeignKey("scans.scan_id"), index=True, nullable=False)
    # Title of the report (e.g., 'Weekly Security Audit')
    title = Column(String(255), nullable=False)
    # Category of the report
    type = Column(String(100))
    # Generation status
    status = Column(String(50), default="Generated")
    # Timestamp of generation (Strictly India Standard Time)
    generated_at = Column(DateTime, default=get_ist)
    # Full report metrics stored as a JSON string
    content = Column(String) 
