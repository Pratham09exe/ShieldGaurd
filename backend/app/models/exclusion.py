"""
Exclusion Database Model
------------------------
Stores file and directory paths that the scanner should skip. 
Linked to the user's security settings.
"""

from sqlalchemy import Column, String, DateTime, Boolean, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base, get_ist
import uuid

class Exclusion(Base):
    """Represents a path excluded from security scans."""
    __tablename__ = "exclusions"

    # Unique identifier for each exclusion entry
    exclusion_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Reference to the parent settings record (linked to user_id)
    setting_id = Column(String(36), ForeignKey("settings.setting_id"), index=True, nullable=False)
    # The absolute file or directory path to ignore
    path = Column(String(1024), nullable=False)
    # [Suggestion] Toggle for enabling/disabling the exclusion without deleting it
    is_active = Column(Boolean, default=True)
    # [Suggestion] Timestamp for when the exclusion was added (Strictly India Standard Time)
    created_at = Column(DateTime, default=get_ist)
