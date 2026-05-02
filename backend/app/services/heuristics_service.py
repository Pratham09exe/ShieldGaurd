"""
Heuristics Service
------------------
Advanced threat detection using:
1. YARA: A tool for pattern matching (identifying malware based on strings/hex).
2. VirusTotal API: Cloud-based analysis for file hashes.
"""

import os
import requests
try:
    import yara  # type: ignore
except ImportError:
    # If yara-python is not installed, we fallback gracefully
    yara = None
import hashlib

class HeuristicsService:
    """Service for pattern-based and cloud-based malware detection."""
    
    def __init__(self):
        # API Key for VirusTotal, fetched from environment variables
        self.vt_api_key = os.getenv("VIRUSTOTAL_API_KEY")
        self.rules = None
        self._load_yara_rules()

    def _load_yara_rules(self):
        """
        Compiles YARA rules from a string. 
        In a production environment, these would be loaded from .yar files.
        """
        if not yara:
            return

        try:
            # Example YARA rules for common malicious strings
            rules_str = """
            rule Suspicious_Strings {
                strings:
                    $a = "powershell -enc"
                    $b = "cmd.exe /c"
                    $c = "InternetOpenUrlA"
                    $d = "WScript.Shell"
                condition:
                    any of them
            }
            """
            self.rules = yara.compile(source=rules_str)
        except Exception as e:
            print(f"[HeuristicsService] Error loading YARA rules: {e}")

    def scan_yara(self, file_path: str):
        """
        Scans a physical file against the compiled YARA rules.
        Returns a list of matching rule names.
        """
        if not self.rules or not os.path.exists(file_path):
            return []
        try:
            matches = self.rules.match(file_path)
            return [m.rule for m in matches]
        except Exception:
            return []

    def check_virustotal(self, file_hash: str):
        """
        Queries the VirusTotal API v3 using a file hash (SHA256).
        Returns a summary of malicious detections from multiple antivirus vendors.
        """
        if not self.vt_api_key:
            return None
            
        url = f"https://www.virustotal.com/api/v3/files/{file_hash}"
        headers = {"x-apikey": self.vt_api_key}
        
        try:
            # Send a GET request to the VT API
            response = requests.get(url, headers=headers, timeout=5)
            if response.status_code == 200:
                data = response.json()
                # Extract stats about how many engines flagged the file
                stats = data['data']['attributes']['last_analysis_stats']
                return {
                    "malicious": stats['malicious'],
                    "suspicious": stats['suspicious'],
                    "undetected": stats['undetected']
                }
        except Exception as e:
            print(f"[HeuristicsService] VirusTotal API Error: {e}")
        return None

# Export a singleton instance
heuristics_service = HeuristicsService()
