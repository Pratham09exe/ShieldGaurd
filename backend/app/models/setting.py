"""
Settings Database Model
-----------------------
Defines the structure of the 'settings' table, storing user-specific 
configurations for the antivirus engine.
"""

from sqlalchemy import Column, String, Boolean, JSON, ForeignKey
from ..core.database import Base
import uuid

class Setting(Base):
    """Stores a user's custom security preferences and scan schedules."""
    __tablename__ = "settings"

    # Unique identifier for the settings record
    setting_id = Column(String(36), primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    # Link to the user who owns these settings
    user_id = Column(String(36), ForeignKey("users.user_id"), index=True, nullable=False)
    # Toggle for background watchdog monitor
    real_time_protection = Column(Boolean, default=True)
    # Toggle for automatic malware definition sync
    auto_updates = Column(Boolean, default=True)
    # Toggle for desktop/UI alerts
    notifications = Column(Boolean, default=True)
    # Frequency of scheduled scans (Daily, Weekly, etc.)
    scan_frequency = Column(String(50), default="Daily")
    # Specific time for the scheduled scan (HH:MM)
    scan_time = Column(String(10), default="02:00")
    # UI Theme preference
    theme = Column(String(20), default="dark")
    # Preferred language
    language = Column(String(20), default="en")
    # [Note] The exclusion_list was moved to a dedicated 'exclusions' table 
    # to support better indexing and scalability. The JSON column is no longer used.
