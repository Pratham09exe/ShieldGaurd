"""
Report Service
--------------
Handles the generation of security analytics, health scores, 
and historical threat statistics for the user dashboard.
"""

import json
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models import Threat, Quarantine, Report
from ..core.database import get_ist
from .scanner_service import scanner_service

class ReportService:
    """Service to calculate security metrics and generate summary reports."""
    
    def calculate_health_score(self, db: Session, user_id: str):
        """
        Calculates a system health score (0-100).
        Starting from 100, we subtract points for active threats and 
        persistence findings (the most dangerous type of threat).
        """
        score = 100
        
        # Deduct points for active threats
        active_threats = db.query(Threat).filter(
            Threat.status == "Active",
            Threat.user_id == user_id
        ).count()
        if active_threats > 0:
            import math
            # Penalty scales logarithmically so that even a few threats drop the score significantly
            score -= (math.log10(active_threats + 1) * 10)
        
        # Higher penalty for persistence findings
        persistence_count = db.query(Threat).filter(
            Threat.title.like("Persistence%"),
            Threat.user_id == user_id
        ).count()
        score -= (persistence_count * 5)
        
        return max(0, min(100, int(score)))

    def get_daily_threat_stats(self, db: Session, user_id: str):
        """
        Aggregates threat detections for the last 7 days.
        Used by the dashboard charts (Recharts) to show trends.
        """
        # Calculate the dates for the last 7 days
        days = []
        for i in range(6, -1, -1):
            date = (get_ist() - timedelta(days=i)).date()
            days.append(date)
            
        stats = []
        for day in days:
            # Query threats
            critical = db.query(Threat).filter(
                func.date(Threat.detected_at) == day,
                Threat.severity.in_(['High', 'Critical']),
                Threat.user_id == user_id
            ).count()
            # Query moderate threats
            moderate = db.query(Threat).filter(
                func.date(Threat.detected_at) == day,
                Threat.severity.in_(['Medium', 'Moderate']),
                Threat.user_id == user_id
            ).count()
            
            stats.append({
                "name": day.strftime("%a").upper(), # Mon, Tue, etc.
                "critical": critical,
                "moderate": moderate
            })
        return stats

    def generate_snapshot(self, db: Session, title: str, report_type: str, user_id: str, scan_id: str = None):
        """
        Creates a 'Report' record in the database containing a snapshot 
        of the system's current security state.
        """
        stats = {
            "health_score": self.calculate_health_score(db, user_id),
            "total_threats": db.query(Threat).filter(Threat.user_id == user_id).count(),
            "quarantined_items": db.query(Quarantine).filter(
                Quarantine.status == "Quarantined",
                Quarantine.user_id == user_id
            ).count(),
            "vault_size_mb": round(scanner_service.get_quarantine_stats(user_id)["size_bytes"] / (1024**2), 2),
            "generated_at": get_ist().isoformat(),
            "critical_threats": db.query(Threat).filter(
                Threat.severity == "High",
                Threat.user_id == user_id
            ).count()
        }
        
        # Save the snapshot as a JSON-encoded string in the database
        report = Report(
            title=title,
            type=report_type,
            content=json.dumps(stats),
            scan_id=scan_id
        )
        db.add(report)
        db.commit()
        db.refresh(report)
        return report

    def get_uptime_history(self):
        """
        Simulates system uptime history for the dashboard chart.
        In a real app, this would be fetched from server logs.
        """
        import random
        # Returning objects with 'val' key as expected by the frontend Recharts component
        return [{"val": round(random.uniform(98.5, 100.0), 2)} for _ in range(30)]

# Export a singleton instance
report_service = ReportService()
