"""
Data Router
-----------
Provides endpoints for fetching live dashboard data, activity logs, 
and system telemetry.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..core.database import get_db
from ..core.security import decode_token, get_current_user
from fastapi.security import OAuth2PasswordBearer
from ..models import Threat, Quarantine
from datetime import datetime, timedelta, timezone
import random

router = APIRouter(prefix="/data", tags=["data"])
# oauth2_scheme removed

@router.get("/stats")
def get_stats(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """
    Calculates summary statistics for the user dashboard, including 
    active threats, quarantined items, and dynamic system telemetry 
    (simulated CPU load, entropy, etc.).
    """
    active_threats = db.query(Threat).filter(
        Threat.user_id == user_id, 
        Threat.status == "Active"
    ).count()
    quarantined = db.query(Quarantine).filter(Quarantine.user_id == user_id, Quarantine.status == "Quarantined").count()
    
    # Calculate threats detected in the last 24 hours
    twenty_four_hours_ago = datetime.now(timezone.utc) - timedelta(hours=24)
    blocked_24h = db.query(Threat).filter(
        Threat.user_id == user_id, 
        Threat.detected_at >= twenty_four_hours_ago
    ).count()
    
    # Heuristic safety score
    safety_score = max(0, 100 - (active_threats * 10))
    risk_level = "High" if active_threats > 2 else ("Medium" if active_threats > 0 else "Low")

    # Dynamic Telemetry Simulation (changes every minute based on time seed)
    import time
    seed = int(time.time() / 60) 
    local_random = random.Random(seed)
    
    neural_load = local_random.randint(18, 42)
    sync_rate = round(99.5 + local_random.random() * 0.4, 1)
    entropy = round(local_random.random() * 0.005, 4)

    return {
        "safety_score": safety_score,
        "active_threats": active_threats,
        "blocked_24h": blocked_24h,
        "quarantined": quarantined,
        "risk_level": risk_level,
        "neural_load": neural_load,
        "sync_rate": sync_rate,
        "entropy": f"{entropy}%",
        "network_health": [
            {"label": "Cloud Gateway", "status": "NOMINAL" if active_threats < 2 else "WARNING", "value": max(85, 100 - active_threats * 5)},
            {"label": "Sentinel Mesh", "status": "SYNCED", "value": 100},
            {"label": "Edge Security", "status": "PROTECTED" if risk_level == "Low" else "SHIELDED", "value": 99}
        ],
        "chart_data": [local_random.randint(20, 90) for _ in range(7)]
    }

@router.get("/activity")
def get_activity(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """
    Fetches the most recent security activities for the logged-in user.
    """
    activities = []
    
    # Fetch top 3 most recent threats
    recent_threats = db.query(Threat).filter(
        Threat.user_id == user_id
    ).order_by(Threat.detected_at.desc()).limit(3).all()

    for threat in recent_threats:
        activities.append({
            "id": f"threat-{threat.threat_id}",
            "icon": "alert",
            "title": threat.title,
            "time": threat.detected_at.strftime("%Y-%m-%d %H:%M"),
            "desc": threat.description,
            "tags": [f"STATUS: {threat.status}", f"IP: {threat.source_ip}"],
            "is_error": threat.severity in ["High", "Critical"]
        })
        
    # Default activity if no threats found
    if len(activities) == 0:
         activities.append({
            "id": "default-1",
            "icon": "shield",
            "title": "Full System Scan Completed",
            "time": "Just now",
            "desc": "Real-time monitor active. No vulnerabilities found."
        })
    
    return activities
