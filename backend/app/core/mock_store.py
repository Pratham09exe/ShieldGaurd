from datetime import datetime, timedelta
import uuid

# In-memory data store for the ShieldGuard prototype
# This resets when the server restarts.

class MockStore:
    def __init__(self):
        self.users = [
            {
                "user_id": "user-01",
                "email": "analyst@shieldguard.io",
                "full_name": "Senior Analyst",
                "password": "password123",
                "created_at": datetime.now()
            }
        ]
        self.threats = [
            {
                "threat_id": "1",
                "title": "Trojan.Win32.Generic Intercepted",
                "description": "Suspicious binary detected attempting to modify system registry.",
                "severity": "High",
                "status": "Active",
                "source_ip": "192.168.1.104",
                "detected_at": (datetime.now() - timedelta(minutes=45)).isoformat()
            },
            {
                "threat_id": "2",
                "title": "Unauthorized SSH Attempt",
                "description": "Brute force attempt detected on gateway node.",
                "severity": "Critical",
                "status": "Quarantined",
                "source_ip": "45.12.88.23",
                "detected_at": (datetime.now() - timedelta(hours=2)).isoformat()
            },
            {
                "threat_id": "3",
                "title": "Adware.JS.Evo Intercepted",
                "description": "Malicious script blocked during browser session.",
                "severity": "Low",
                "status": "Deleted",
                "source_ip": "Localhost",
                "detected_at": (datetime.now() - timedelta(hours=5)).isoformat()
            }
        ]
        
        self.quarantine = [
            {
                "quarantine_id": "q1",
                "filename": "suspicious_installer.exe",
                "path": "C:/Downloads/",
                "threat_type": "Trojan.Generic",
                "status": "Quarantined",
                "quarantined_at": (datetime.now() - timedelta(days=1)).isoformat()
            },
            {
                "quarantine_id": "q2",
                "filename": "patch_v12.zip",
                "path": "D:/Temp/",
                "threat_type": "Malware.Heuristic",
                "status": "Quarantined",
                "quarantined_at": (datetime.now() - timedelta(hours=12)).isoformat()
            }
        ]
        
        self.reports = [
            {
                "report_id": "r1",
                "title": "Weekly Security Audit",
                "type": "Scan",
                "status": "Generated",
                "generated_at": (datetime.now() - timedelta(days=3)).isoformat()
            },
            {
                "report_id": "r2",
                "title": "Critical Incident Recap - Mar 12",
                "type": "Activity",
                "status": "Generated",
                "generated_at": (datetime.now() - timedelta(days=7)).isoformat()
            }
        ]
        
        self.settings = {
            "real_time_protection": True,
            "auto_updates": True,
            "notifications": True,
            "scan_frequency": "Daily",
            "scan_time": "02:00",
            "theme": "dark",
            "language": "en",
            "exclusion_list": ["C:/Projects/Safe/", "D:/Media/Games/"]
        }

    # Threats CRUD
    def get_threats(self):
        return [t for n in self.threats if (t := n) and t["status"] != "Deleted"]

    def update_threat(self, threat_id, status):
        for threat in self.threats:
            if threat["threat_id"] == threat_id:
                threat["status"] = status
                return threat
        return None

    def delete_threat(self, threat_id):
        for threat in self.threats:
            if threat["threat_id"] == threat_id:
                threat["status"] = "Deleted"
                return True
        return False

    # Quarantine CRUD
    def get_quarantine(self):
        return [q for n in self.quarantine if (q := n) and q["status"] == "Quarantined"]

    def update_quarantine(self, item_id, status):
        for item in self.quarantine:
            if item["quarantine_id"] == item_id:
                item["status"] = status
                return item
        return None

    # Reports CRUD
    def get_reports(self):
        return self.reports

    def add_report(self, title, report_type):
        new_report = {
            "report_id": str(uuid.uuid4()),
            "title": title,
            "type": report_type,
            "status": "Generated",
            "generated_at": datetime.now().isoformat()
        }
        self.reports.insert(0, new_report)
        return new_report

    # Settings CRUD
    def get_settings(self):
        return self.settings

    def update_settings(self, new_settings):
        self.settings.update(new_settings)
        return self.settings

    # User CRUD
    def get_user_by_email(self, email):
        for user in self.users:
            if user["email"] == email:
                return user
        return None

    def create_user(self, email, full_name, password):
        new_user = {
            "user_id": str(uuid.uuid4()),
            "email": email,
            "full_name": full_name,
            "password": password, # In a real app we'd hash this, but for mock it's fine
            "created_at": datetime.now()
        }
        self.users.append(new_user)
        return new_user

store = MockStore()
