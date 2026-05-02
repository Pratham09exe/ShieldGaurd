"""
Notification Service
--------------------
Handles the creation and retrieval of system notifications.
"""

from sqlalchemy.orm import Session
from ..models.notification import Notification
from typing import List

class NotificationService:
    """Service for managing user notifications."""

    @staticmethod
    def create_notification(db: Session, user_id: str, title: str, message: str, type: str = "info") -> Notification:
        """Creates and persists a new notification for a specific user."""
        notification = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=type,
            is_read=False
        )
        db.add(notification)
        db.commit()
        db.refresh(notification)
        return notification

    @staticmethod
    def get_user_notifications(db: Session, user_id: str, limit: int = 50) -> List[Notification]:
        """Fetches the most recent notifications for a user."""
        return db.query(Notification).filter(
            Notification.user_id == user_id
        ).order_by(Notification.created_at.desc()).limit(limit).all()

    @staticmethod
    def mark_as_read(db: Session, notification_id: str, user_id: str) -> bool:
        """Marks a specific notification as read."""
        notification = db.query(Notification).filter(
            Notification.notification_id == notification_id,
            Notification.user_id == user_id
        ).first()
        if notification:
            notification.is_read = True
            db.commit()
            return True
        return False

notification_service = NotificationService()
