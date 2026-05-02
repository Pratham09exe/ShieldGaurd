"""
Schedule Service
----------------
Manages automated background tasks, such as scheduled system scans 
and automatic malware definition updates.
"""

import time
import threading
from datetime import datetime
from sqlalchemy.orm import Session
from ..core.database import SessionLocal
from ..models import Setting
from .scanner_service import scanner_service
from .exclusion_service import exclusion_service
import logging

class ScheduleService:
    """Service to handle time-based automated security tasks."""
    
    def __init__(self):
        self.is_running = False
        self.thread = None
        self.logger = logging.getLogger("ScheduleService")
        self.logger.setLevel(logging.INFO)

    def start(self):
        """Starts the background worker thread."""
        if self.is_running:
            return
        
        self.is_running = True
        # Run the loop in a daemon thread so it doesn't block app shutdown
        self.thread = threading.Thread(target=self._run_loop, daemon=True)
        self.thread.start()
        self.logger.info("Background ScheduleService started.")

    def stop(self):
        """Stops the background worker thread."""
        self.is_running = False
        if self.thread:
            self.thread.join(timeout=2)
        self.logger.info("Background ScheduleService stopped.")

    def _run_loop(self):
        """The main loop that checks for pending tasks every minute."""
        while self.is_running:
            try:
                self._check_schedules()
            except Exception as e:
                self.logger.error(f"Error in schedule loop: {e}")
            
            # Wait for 60 seconds before next check
            # We sleep in smaller increments to allow for faster shutdown responsiveness
            for _ in range(60):
                if not self.is_running:
                    break
                time.sleep(1)

    def _check_schedules(self):
        """
        Queries the database for user settings and checks if any 
        tasks (like scans) are scheduled for the current time.
        """
        now = datetime.now()
        current_time_str = now.strftime("%H:%M") # Format: HH:MM
        
        db: Session = SessionLocal()
        try:
            # Iterate through all users to see if any have a scan scheduled for 'now'
            all_settings = db.query(Setting).all()

            for setting in all_settings:
                user_id = setting.user_id
                setting_id = setting.setting_id
                
                # [1. Scheduled Scan Check]
                if setting.scan_time == current_time_str:
                    self.logger.info(f"Triggering scheduled scan for user: {user_id}")
                    # Fetch exclusions for this setting
                    exclusions = exclusion_service.get_user_exclusions(db, setting_id)
                    # Run the scan in its own thread to avoid blocking the scheduler
                    threading.Thread(
                        target=self._execute_scan,
                        args=(user_id, exclusions),
                        daemon=True
                    ).start()
                
                # [2. Auto-Updates Check]
                # Simulates checking for new malware definitions every 12 hours (noon and midnight)
                if setting.auto_updates and current_time_str in ["00:00", "12:00"]:
                    self.logger.info(f"ShieldGuard: Auto-updating malware definitions for user: {user_id}")
                    # In a real application, this would fetch new YARA rules or malicious hashes from a server
                
        finally:
            db.close()

    def _execute_scan(self, user_id, exclusion_list):
        """Runs a full system scan for the specified user."""
        db: Session = SessionLocal()
        try:
            # Define the paths to scan (focusing only on the D: partition)
            base_paths = ["D:/"] 
            scanner_service.scan_directory_fast(base_paths, db, user_id, exclusion_list)
            self.logger.info(f"Scheduled scan completed for user: {user_id}")
        except Exception as e:
            self.logger.error(f"Failed to execute scheduled scan for user {user_id}: {e}")
        finally:
            db.close()

# Export a singleton instance
schedule_service = ScheduleService()
