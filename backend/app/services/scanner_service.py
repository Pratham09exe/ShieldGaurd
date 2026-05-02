"""
Scanner Service
---------------
The core engine of ShieldGuard. It handles file hashing, entropy calculation, 
PE (Portable Executable) analysis, and quarantine logic.
"""

import os
import hashlib
import shutil
from datetime import datetime, timedelta
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..core.database import SessionLocal, get_ist
from ..models import Threat, Quarantine, Scan, Report
import math
import pefile
import psutil
from cryptography.fernet import Fernet
import logging
from ..core.config import settings

# [Encryption for Quarantine]
# We use Fernet (symmetric encryption) to "vault" malicious files.
# This prevents them from being executed while they are in the quarantine folder.
cipher_suite = Fernet(settings.QUARANTINE_VAULT_KEY.encode())

# [Malware Signatures]
# A dictionary of known malicious SHA256 hashes for quick lookup.
MALICIOUS_HASHES = {
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855": "Empty.File.Test.Malware",
}

# Define quarantine relative to project root (D:\Project\Quarantine)
# We go up 4 levels from this file's location to reach the project root
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
QUARANTINE_DIR = os.path.join(BASE_DIR, "Quarantine")

class ScannerService:
    """Main service for managing scans and threat detection."""
    
    def __init__(self):
        # Dictionary mapping user_id -> scan_state
        self.scan_states = {}
        
    def get_user_state(self, user_id: str):
        """Returns the current scan state for a specific user, initializing it if necessary."""
        if user_id not in self.scan_states:
            self.scan_states[user_id] = {
                "status": "idle", 
                "scanned": 0, 
                "threats": 0, 
                "current_dir": "",
                "registry_status": "idle",
                "tasks_status": "idle"
            }
        return self.scan_states[user_id]

    def cancel_scan(self, user_id: str):
        """Signals the ongoing scan for the user to stop."""
        state = self.get_user_state(user_id)
        if state["status"] == "scanning":
            state["status"] = "cancelled"
            return True
        return False
        
    @staticmethod
    def calculate_entropy(file_path: str) -> float:
        """
        Calculates the Shannon Entropy of a file.
        High entropy (> 7.2) often indicates that a file is encrypted or packed, 
         which is a common technique used by malware to hide its code.
        """
        try:
            occurences = [0] * 256
            file_size = 0
            with open(file_path, "rb") as f:
                for chunk in iter(lambda: f.read(4096), b""):
                    file_size += len(chunk)
                    for byte in chunk:
                        occurences[byte] += 1
                        
            if file_size == 0:
                return 0.0
                
            entropy = 0
            for x in occurences:
                if x > 0:
                    p_x = float(x) / file_size
                    entropy -= p_x * math.log2(p_x)
            return entropy
        except Exception:
            return 0.0

    @staticmethod
    def analyze_pe(file_path: str) -> list:
        """
        Analyzes the Portable Executable (PE) headers of Windows binaries (.exe, .dll).
        Looks for suspicious characteristics like sections with both Write and Execute permissions.
        """
        findings = []
        try:
            pe = pefile.PE(file_path)
            for section in pe.sections:
                # Check for Read-Write-Execute sections (highly suspicious)
                if section.IMAGE_SCN_MEM_EXECUTE and section.IMAGE_SCN_MEM_WRITE:
                    findings.append(f"Suspicious Section: {section.Name.decode().strip()} (RWX permissions)")
            return findings
        except Exception:
            return []

    @staticmethod
    def get_all_partitions() -> list:
        """Returns a list of all accessible drive partitions on the system."""
        partitions = []
        try:
            for p in psutil.disk_partitions():
                if 'cdrom' in p.opts or p.fstype == '':
                    continue
                if os.path.exists(p.mountpoint):
                    partitions.append(p.mountpoint)
            return partitions
        except Exception:
            return ["D:/Project"] # Fallback

    @staticmethod
    def calculate_sha256(file_path: str) -> str:
        """Generates a SHA256 cryptographic hash of a file for signature matching."""
        try:
            sha256_hash = hashlib.sha256()
            with open(file_path, "rb") as f:
                for byte_block in iter(lambda: f.read(4096), b""):
                    sha256_hash.update(byte_block)
            return sha256_hash.hexdigest()
        except Exception:
            return ""

    @staticmethod
    def scan_file(file_path: str, user_id: str):
        """
        Scans a single file using multiple heuristic methods:
        1. Signature Matching (SHA256)
        2. Filename Keywords (e.g., 'virus', 'trojan')
        3. Entropy Analysis (Detecting packing/encryption)
        4. PE Analysis (Windows binary structure)
        5. YARA Rule Matching
        """
        if file_path.upper().startswith("C:"):
            return None

        if not os.path.exists(file_path):
            return None

        # Calculate Hash
        file_hash = ScannerService.calculate_sha256(file_path)
        filename = os.path.basename(file_path)
        
        is_malicious = False
        threat_name = ""

        # Check against known malicious hashes
        if file_hash in MALICIOUS_HASHES:
            is_malicious = True
            threat_name = MALICIOUS_HASHES[file_hash]
        # Check for suspicious keywords in filename
        elif any(keyword in filename.lower() for keyword in ["malware", "virus", "eicar", "trojan", "ransom"]):
            is_malicious = True
            threat_name = "Heuristic.Suspicious.Filename"
        
        # Advanced Heuristic Checks
        if not is_malicious:
            # Check Entropy for executables
            if filename.lower().endswith(('.exe', '.dll', '.scr', '.bin')):
                entropy = ScannerService.calculate_entropy(file_path)
                if entropy > 7.2:
                    is_malicious = True
                    threat_name = "Heuristic.HighEntropy.Packed"
                
                # PE Structure Analysis
                pe_findings = ScannerService.analyze_pe(file_path)
                if pe_findings:
                    is_malicious = True
                    threat_name = "Heuristic.PE.SuspiciousSections"
                
                # Pattern Matching with YARA rules
                from .heuristics_service import heuristics_service
                yara_matches = heuristics_service.scan_yara(file_path)
                if yara_matches:
                    is_malicious = True
                    threat_name = f"Heuristic.YARA.{yara_matches[0]}"

        if is_malicious:
            # Found a threat! Create a record in the database.
            db: Session = SessionLocal()
            try:
                description = f"Suspicious file '{filename}' flagged by {threat_name}."
                if threat_name == "Heuristic.PE.SuspiciousSections":
                    description += " Found Read-Write-Execute permissions in binary sections."
                elif threat_name == "Heuristic.HighEntropy.Packed":
                    description += " File appears to be compressed or encrypted with high entropy."

                # Create Threat record
                threat = Threat(
                    user_id=user_id,
                    title=f"{threat_name} Intercepted",
                    description=description,
                    severity="High" if "eicar" in filename.lower() or "ransom" in filename.lower() else "Medium",
                    status="Active",
                    source_ip="Local System",
                )
                db.add(threat)
                db.commit()
                db.refresh(threat)

                # Automatically move the malicious file to the encrypted vault (quarantine)
                ScannerService.quarantine_file(file_path, threat_name, user_id, db, threat.threat_id)

                # [Persistence] Create a notification for the detection
                from .notification_service import notification_service
                notification_service.create_notification(
                    db, 
                    user_id, 
                    title="Threat Detected", 
                    message=f"A malicious file was intercepted: {filename}",
                    type="error"
                )
                return threat
            finally:
                db.close()
        
        return None
        
    def scan_directory_fast(self, base_paths: list, db: Session, user_id: str, exclusion_list: list = None):
        """
        Recursively scans a list of directories for malicious files.
        Also performs persistence scans (Registry/Tasks) at the end of the file scan.
        """
        state = self.get_user_state(user_id)
        state.update({
            "status": "scanning", 
            "scanned": 0, 
            "threats": 0, 
            "current_dir": "",
            "registry_status": "pending",
            "tasks_status": "pending"
        })

        # [Persistence] Create a Scan record
        scan_type = "Deep" if len(base_paths) > 2 else "Custom"
        scan_rec = Scan(
            user_id=user_id,
            scan_type=scan_type,
            status="started",
            target_path="; ".join(base_paths)
        )
        db.add(scan_rec)
        db.commit()
        db.refresh(scan_rec)
        scan_id = scan_rec.scan_id
        
        # Directories to skip to speed up the scan and avoid permission errors
        ignored_dirs = {'node_modules', '.git', 'venv', '__pycache__', 'env', 'build', 'dist'}
        if exclusion_list:
            ignored_dirs.update(exclusion_list)
        
        def _scan(path: str):
            try:
                with os.scandir(path) as it:
                    for entry in it:
                        # INSTANT KILL: Check if user stopped the scan between every file
                        if state["status"] == "cancelled":
                            return

                        # STRICT BLOCK: Never scan the Quarantine folder or the backend system files
                        if entry.name in ignored_dirs or entry.path in ignored_dirs or \
                           entry.path.upper().startswith("C:") or \
                           entry.path == QUARANTINE_DIR or \
                           "backend" in entry.path.lower():
                            continue

                        if entry.is_dir(follow_symlinks=False):
                            state["current_dir"] = entry.path
                            _scan(entry.path)
                        elif entry.is_file(follow_symlinks=False):
                            state["scanned"] += 1
                            threat = self.scan_file(entry.path, user_id)
                            if threat:
                                state["threats"] += 1
            except PermissionError:
                pass
            except Exception:
                pass

        # Start the recursive scan
        for base_path in base_paths:
            if state["status"] == "cancelled":
                break
                
            if os.path.exists(base_path):
                state["current_dir"] = base_path
                _scan(base_path)

        if state["status"] == "cancelled":
            state["current_dir"] = "Scan aborted by user."
            return

        state["status"] = "completed"
        state["current_dir"] = "Analyzing persistence..."
        
        # [Persistence Scan]
        # Checks if the system has been compromised by looking for startup items.
        from .persistence_service import persistence_scanner
        state["registry_status"] = "scanning"
        reg_findings = persistence_scanner.scan_registry()
        state["registry_status"] = "threats" if reg_findings else "clean"

        state["tasks_status"] = "scanning"
        task_findings = persistence_scanner.scan_scheduled_tasks()
        state["tasks_status"] = "threats" if task_findings else "clean"

        persistence_findings = reg_findings + task_findings
        if persistence_findings:
            db_inst = SessionLocal()
            try:
                for finding in persistence_findings:
                    state["threats"] += 1
                    t = Threat(
                        title=f"Persistence.{finding['type']}.Suspicious",
                        description=f"{finding['reason']} Found at: {finding['location']} (Value: {finding['value']})",
                        severity="High",
                        status="Active",
                        user_id=user_id,
                        source_ip="Local System"
                    )
                    db_inst.add(t)
                db_inst.commit()
            finally:
                db_inst.close()

        state["current_dir"] = "Scan finished"

        # [Persistence] Update Scan record and create summary notification
        from .notification_service import notification_service
        db_inst = SessionLocal()
        try:
            # Update scan record
            s = db_inst.query(Scan).filter(Scan.scan_id == scan_id).first()
            if s:
                s.status = "completed" if state["status"] != "cancelled" else "cancelled"
                s.scanned_count = state["scanned"]
                s.threats_found = state["threats"]
                s.completed_at = get_ist()
                db_inst.commit()

            notification_service.create_notification(
                db_inst,
                user_id,
                title="Scan Completed",
                message=f"Scan finished. Found {state['threats']} threats.",
                type="success" if state["threats"] == 0 else "warning"
            )
        finally:
            db_inst.close()

    @staticmethod
    def quarantine_file(file_path: str, threat_type: str, user_id: str, db: Session = None, threat_id: str = None):
        """
        Encrypts a malicious file and moves it to the Quarantine directory.
        This neutralizes the threat while preserving the file for analysis or restoration.
        """
        if not os.path.exists(file_path):
            return False
            
        # Prevent quarantining critical system or project files
        if "backend" in file_path.lower() or "frontend" in file_path.lower() or file_path.endswith('.env'):
            logging.warning(f"SECURITY ALERT: Attempted to quarantine critical system file: {file_path}")
            return False
            
        filename = os.path.basename(file_path)
        os.makedirs(QUARANTINE_DIR, exist_ok=True)
        
        try:
            db_provided = db is not None
            if not db_provided:
                db = SessionLocal()

            # Create a Quarantine record in the database
            quarantined_item = Quarantine(
                file_name=filename,
                file_path=file_path,
                threat_id=threat_id,
                threat_type=threat_type,
                status="Quarantined",
                user_id=user_id
            )
            db.add(quarantined_item)
            db.commit()
            db.refresh(quarantined_item)

            # Define the destination path in the vault
            dest_path = os.path.join(QUARANTINE_DIR, f"{quarantined_item.quarantine_id}.vault")
            
            # Read, Encrypt, and Write the file
            with open(file_path, "rb") as f:
                original_data = f.read()
            
            encrypted_data = cipher_suite.encrypt(original_data)
            
            with open(dest_path, "wb") as f:
                f.write(encrypted_data)

            logging.info(f"File {filename} quarantined and logged to DB (ID: {quarantined_item.quarantine_id}).")
            
            # Delete the original malicious file from the system
            os.remove(file_path) 
            
            if not db_provided:
                db.close()
                
            return True
        except Exception as e:
            logging.error(f"Error vaulting file: {e}")
            return False

    @staticmethod
    def restore_quarantined_file(item_id: str, db: Session):
        """Decrypts a file from the vault and moves it back to its original location."""
        item = db.query(Quarantine).filter(Quarantine.quarantine_id == item_id).first()
        if not item:
            logging.error(f"Restore failed: Item ID {item_id} not found in database.")
            return False
            
        # Try primary naming convention (.vault)
        vault_path = os.path.join(QUARANTINE_DIR, f"{item.quarantine_id}.vault")
        
        # Fallback to secondary naming convention ([filename].quarantined)
        if not os.path.exists(vault_path):
            legacy_path = os.path.join(QUARANTINE_DIR, f"{item.file_name}.quarantined")
            if os.path.exists(legacy_path):
                vault_path = legacy_path
            else:
                logging.error(f"Restore failed: Physical file not found for {item.file_name} at {vault_path} or {legacy_path}")
                return False
            
        try:
            # Decrypt the file data
            with open(vault_path, "rb") as f:
                encrypted_data = f.read()
            
            try:
                decrypted_data = cipher_suite.decrypt(encrypted_data)
            except Exception as decrypt_error:
                logging.warning(f"Decryption failed for {item.file_name}. Restoring raw file as-is. Error: {decrypt_error}")
                # Fallback: Just use the encrypted data if we can't decrypt it 
                # (helps clear out recursive loop junk)
                decrypted_data = encrypted_data

            # Restore the file to its original path
            os.makedirs(os.path.dirname(item.file_path), exist_ok=True)
            with open(item.file_path, "wb") as f:
                f.write(decrypted_data)
                
            # Remove from vault and update database status
            os.remove(vault_path)
            item.status = "Restored"
            db.commit()
            return True
        except Exception as e:
            logging.error(f"Critical error during vault restoration for {item.file_name}: {e}")
            return False

    @staticmethod
    def delete_quarantined_file(item_id: str, db: Session):
        """Permanently deletes a file from the vault and removes its database record."""
        item = db.query(Quarantine).filter(Quarantine.quarantine_id == item_id).first()
        if not item:
            return False
            
        vault_path = os.path.join(QUARANTINE_DIR, f"{item.quarantine_id}.vault")
        
        try:
            if os.path.exists(vault_path):
                os.remove(vault_path)
            
            # Delete from DB entirely
            db.delete(item)
            db.commit()
            return True
        except Exception as e:
            print(f"Error deleting file: {e}")
            return False

    @staticmethod
    def get_quarantine_stats(user_id: str):
        """Calculates total size and count of quarantined items for a specific user."""
        db: Session = SessionLocal()
        try:
            items = db.query(Quarantine).filter(
                Quarantine.status == "Quarantined",
                Quarantine.user_id == user_id
            ).all()
            
            total_size = 0
            for item in items:
                vault_path = os.path.join(QUARANTINE_DIR, f"{item.quarantine_id}.vault")
                if os.path.exists(vault_path):
                    total_size += os.path.getsize(vault_path)

            return {
                "size_bytes": total_size,
                "count": len(items),
                "capacity_bytes": 5 * 1024 * 1024 * 1024 # 5GB Virtual Limit
            }

        finally:
            db.close()

# Export a singleton instance of the service
scanner_service = ScannerService()
