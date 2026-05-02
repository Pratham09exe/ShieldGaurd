"""
Monitor Service
---------------
Provides real-time file system protection using the 'watchdog' library.
It monitors specific directories (e.g., Downloads) and automatically triggers
a scan whenever a new file is created.
"""

import time
import os
import threading
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from sqlalchemy.orm import Session
from ..core.database import SessionLocal
from .scanner_service import scanner_service

class ShieldCommandEventHandler(FileSystemEventHandler):
    """
    Event handler that intercepts file system events.
    Currently configured to react when a new file is created (on_created).
    """
    def on_created(self, event):
        # Ignore directory creations, only focus on files
        if not event.is_directory:
            # Check system settings to see if Real-Time Protection is enabled
            db: Session = SessionLocal()
            try:
                from ..models.setting import Setting
                # We fetch the global settings to see if the user has disabled the monitor
                settings = db.query(Setting).first()
                if settings and not settings.real_time_protection:
                    print(f"Monitor: File detected but real-time protection is DISABLED. Skipping scan for {event.src_path}")
                    return

                print(f"Monitor: New file detected -> {event.src_path}. Intercepting...")
                
                # Wait briefly (1s) to ensure the file is completely written to disk before we try to read it
                time.sleep(1)
                
                # Trigger a scan on the new file. 
                # We pass 'SYSTEM' as the user_id since this is an automated background scan.
                scanner_service.scan_file(event.src_path, user_id="SYSTEM")
            finally:
                db.close()

    def on_modified(self, event):
        """Reacts when an existing file is modified."""
        if not event.is_directory:
            # Future enhancement: Scan modified files for delta changes or ransomware patterns
            pass

class MonitorService:
    """Manages the background observer thread that watches for file changes."""
    
    def __init__(self):
        self.observer = None
        # The default directory to watch (can be expanded to include all user drives)
        self.watch_dir = "D:/Project/Downloads"
        self.is_running = False

    def start(self):
        """Initializes and starts the directory observer."""
        if self.is_running:
            return

        # Ensure the watch directory exists
        os.makedirs(self.watch_dir, exist_ok=True)
        
        print(f"Starting real-time protection on {self.watch_dir}...")
        event_handler = ShieldCommandEventHandler()
        self.observer = Observer()
        # Schedule the handler to watch the directory recursively (including subfolders)
        self.observer.schedule(event_handler, self.watch_dir, recursive=True)
        self.observer.start()
        self.is_running = True

    def stop(self):
        """Stops the observer thread gracefully."""
        if self.observer and self.is_running:
            self.observer.stop()
            self.observer.join()
            self.is_running = False
            print("Real-time protection stopped.")

# Export a singleton instance
monitor_service = MonitorService()
