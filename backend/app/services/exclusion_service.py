import logging
from sqlalchemy.orm import Session
from ..models.exclusion import Exclusion
from typing import List

logger = logging.getLogger(__name__)

class ExclusionService:
    """Service for managing scan exclusions."""

    @staticmethod
    def add_exclusion(db: Session, setting_id: str, path: str) -> Exclusion:
        """Adds a new path to the exclusion list without committing."""
        if not path:
            return None
            
        # Check if already exists to avoid duplicates
        existing = db.query(Exclusion).filter(
            Exclusion.setting_id == setting_id,
            Exclusion.path == path
        ).first()
        
        if existing:
            # Ensure it's active if it exists
            if not existing.is_active:
                existing.is_active = True
                db.flush()
            return existing
            
        exclusion = Exclusion(
            setting_id=setting_id,
            path=path,
            is_active=True
        )
        db.add(exclusion)
        db.flush() # Flush to get IDs and verify constraints
        return exclusion

    @staticmethod
    def get_user_exclusions(db: Session, setting_id: str) -> List[str]:
        """Returns a list of active exclusion paths for a specific user/setting."""
        if not setting_id:
            return []
            
        exclusions = db.query(Exclusion).filter(
            Exclusion.setting_id == setting_id,
            Exclusion.is_active == True
        ).all()
        return [e.path for e in exclusions]

    @staticmethod
    def remove_exclusion(db: Session, setting_id: str, path: str) -> bool:
        """Removes a path from the exclusion list without committing."""
        exclusion = db.query(Exclusion).filter(
            Exclusion.setting_id == setting_id,
            Exclusion.path == path
        ).first()
        
        if exclusion:
            db.delete(exclusion)
            db.flush()
            return True
        return False

    @staticmethod
    def sync_exclusions(db: Session, setting_id: str, paths: List[str]):
        """
        Synchronizes the exclusion table with a provided list of paths.
        Uses a single transaction context from the caller.
        """
        try:
            if paths is None:
                return
                
            logger.info(f"Syncing exclusions for setting_id {setting_id}: {paths}")
            current_paths = ExclusionService.get_user_exclusions(db, setting_id)
            
            # Add new ones
            for path in paths:
                if path not in current_paths:
                    ExclusionService.add_exclusion(db, setting_id, path)
            
            # Remove old ones
            for path in current_paths:
                if path not in paths:
                    ExclusionService.remove_exclusion(db, setting_id, path)
                    
            # We don't commit here anymore, let the router handle it
            db.flush()
            
        except Exception as e:
            logger.error(f"Error syncing exclusions: {e}")
            raise e

exclusion_service = ExclusionService()

