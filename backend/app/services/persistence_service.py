"""
Persistence Scanner Service
--------------------------
 Malicious software often tries to "stay alive" on a system after a reboot 
 (persistence). This service scans common Windows locations where malware 
 hides, such as Registry Run keys and Scheduled Tasks.
"""

import os
import subprocess
import json
try:
    import winreg
except ImportError:
    winreg = None # Support non-windows dev environments for linting

class PersistenceScanner:
    """Service to detect system-level persistence mechanisms used by malware."""
    
    @staticmethod
    def scan_registry():
        """
        Scans common Windows Registry 'Run' keys. 
        Programs listed here start automatically when a user logs in.
        We look for suspicious paths (like Temp folders) or script extensions (.vbs, .ps1).
        """
        findings = []
        if not winreg:
            return findings
            
        run_paths = [
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            r"Software\Microsoft\Windows\CurrentVersion\RunOnce"
        ]
        
        # Check both Current User and Local Machine hives
        hives = [winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE]
        
        for hive in hives:
            for path in run_paths:
                try:
                    key = winreg.OpenKey(hive, path, 0, winreg.KEY_READ)
                    i = 0
                    while True:
                        try:
                            # Enumerate through all values in the registry key
                            name, value, _ = winreg.EnumValue(key, i)
                            # Heuristic: Malware often runs from temporary directories
                            if "temp" in value.lower() or value.endswith((".scr", ".vbs", ".ps1")):
                                findings.append({
                                    "type": "Registry",
                                    "location": f"{hive}\\{path}",
                                    "name": name,
                                    "value": value,
                                    "reason": "Suspicious persistence location or file extension."
                                })
                            i += 1
                        except OSError:
                            break # End of enumeration
                    winreg.CloseKey(key)
                except Exception:
                    continue
        return findings

    @staticmethod
    def scan_scheduled_tasks():
        """
        Scans Windows Scheduled Tasks using the 'schtasks' command.
        Malware frequently uses tasks to re-infect a system at specific intervals.
        """
        findings = []
        try:
            # Query tasks in CSV format for easier parsing using the system shell
            # Query tasks without shell=True to prevent OS command injection
            output = subprocess.check_output(["schtasks", "/query", "/fo", "CSV", "/v"], shell=False).decode('utf-8', errors='ignore')
            lines = output.strip().split('\n')
            if len(lines) < 2:
                return findings
                
            import csv
            from io import StringIO
            reader = csv.reader(StringIO(output))
            headers = next(reader)
            
            # Find indices for 'Task Name' and 'Task To Run' columns
            try:
                name_idx = headers.index('TaskName')
                run_idx = headers.index('Task To Run')
            except ValueError:
                # Fallback indices for different Windows locales/versions
                name_idx = 0
                run_idx = 8 if len(headers) > 8 else -1

            if run_idx == -1:
                return findings

            for row in reader:
                if len(row) <= run_idx:
                    continue
                task_name = row[name_idx]
                task_run = row[run_idx]
                
                # Heuristic: Check if the task runs a script interpreter or from a temp folder
                if any(susp in task_run.lower() for susp in ["powershell", "vbs", "temp", "cmd /c", "bitsadmin"]):
                    findings.append({
                        "type": "ScheduledTask",
                        "location": task_name,
                        "value": task_run,
                        "reason": "Task executes suspicious command or script interpreter."
                    })
        except Exception as e:
            print(f"[PersistenceScanner] Error scanning tasks: {e}")
            
        return findings

# Export a singleton instance
persistence_scanner = PersistenceScanner()
