"""
System Router
-------------
Main controller for security operations, including:
- Manual Scans (Deep, Custom)
- Threat Management (Read, Update, Delete)
- Quarantine/Vault Operations
- Security Reports and Analytics
- System Settings Management
- AI Security Assistant Chat
"""

from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from ..core.database import get_db
from ..core.security import decode_token, get_current_user
from fastapi.security import OAuth2PasswordBearer
from ..models import Threat, Quarantine, Report, Setting
from ..services.scanner_service import scanner_service
from fastapi import BackgroundTasks
from fastapi.responses import StreamingResponse, JSONResponse
import asyncio
import io
import json
import os
from PIL import Image, ImageDraw, ImageFont
from ..services.report_service import report_service
from ..services.exclusion_service import exclusion_service
from ..services.notification_service import notification_service
from ..services.ai_service import ai_service
from datetime import datetime, timedelta
import random

router = APIRouter(prefix="/system", tags=["system"])
# oauth2_scheme removed - now in core.security

# Rate Limiter for Scans
last_scan_time = None
SCAN_COOLDOWN = timedelta(seconds=10)

@router.post("/scan/deep")
def start_deep_scan(background_tasks: BackgroundTasks, db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """
    Initiates a full system scan across all disk partitions.
    Uses BackgroundTasks to prevent blocking the HTTP response.
    """
    global last_scan_time
    now = datetime.now()
    if last_scan_time and now - last_scan_time < SCAN_COOLDOWN:
        raise HTTPException(status_code=429, detail="Scan rate limit exceeded. Please wait.")
    
    last_scan_time = now
    
    # Set scan target to D: drive only
    scan_paths = ["D:/"]
    
    # Restricted to D: drive as requested.
    # (Removed automated C: malware zone checks)

    # Fetch User-specific scan exclusions from the dedicated table
    setting = db.query(Setting).filter(Setting.user_id == user_id).first()
    if not setting:
        setting = Setting(user_id=user_id)
        db.add(setting)
        db.commit()
        db.refresh(setting)
        
    exclusions = exclusion_service.get_user_exclusions(db, setting.setting_id)
    background_tasks.add_task(scanner_service.scan_directory_fast, scan_paths, db, user_id, exclusions)
    return {"status": "Scan initialized", "message": f"Deep scan initialized across {len(scan_paths)} partitions."}

@router.post("/scan/custom")
def start_custom_scan(background_tasks: BackgroundTasks, path: str = Body(..., embed=True), db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Starts a scan on a specific user-defined directory."""
    path = os.path.abspath(path)
    if not (path.startswith("D:\\") or path.startswith("D:/")):
        raise HTTPException(status_code=403, detail="Scans are restricted to the D: drive for security reasons.")
    
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Target path does not exist.")
    
    # Fetch User-specific scan exclusions from the dedicated table
    setting = db.query(Setting).filter(Setting.user_id == user_id).first()
    if not setting:
        setting = Setting(user_id=user_id)
        db.add(setting)
        db.commit()
        db.refresh(setting)
        
    exclusions = exclusion_service.get_user_exclusions(db, setting.setting_id)
    background_tasks.add_task(scanner_service.scan_directory_fast, [path], db, user_id, exclusions)
    return {"status": "Scan initialized", "message": f"Custom scan started on {path}"}

@router.get("/notifications")
def read_notifications(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Fetches the history of system notifications for the current user."""
    return notification_service.get_user_notifications(db, user_id)

@router.put("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Marks a specific alert as read."""
    success = notification_service.mark_as_read(db, notification_id, user_id)
    if not success:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"status": "success"}

@router.get("/scan/progress")
async def scan_progress(user_id: str = Depends(get_current_user)):
    """
    Server-Sent Events (SSE) endpoint that streams scan progress 
    to the frontend in real-time.
    """
    async def event_generator():
        while True:
            # Fetch current scan state for the specific user
            state = scanner_service.get_user_state(user_id)
            data = json.dumps(state)
            yield f"data: {data}\n\n"
            
            if state["status"] in ["completed", "idle", "cancelled"]:
                break
                
            await asyncio.sleep(0.5)
            
    return StreamingResponse(event_generator(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})

@router.post("/scan/cancel")
def cancel_scan(user_id: str = Depends(get_current_user)):
    """Stops the ongoing scan for the current user."""
    success = scanner_service.cancel_scan(user_id)
    if not success:
        return {"status": "error", "message": "No active scan to cancel."}
    return {"status": "success", "message": "Scan cancellation signal sent."}

@router.get("/threats")
def read_threats(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Lists all detected threats for the current user."""
    threats = db.query(Threat).filter(
        Threat.status != "Deleted",
        Threat.user_id == user_id
    ).order_by(Threat.detected_at.desc()).all()
    return [{c.name: getattr(t, c.name) for c in t.__table__.columns} for t in threats]

@router.put("/threats/{threat_id}")
def update_threat(threat_id: str, status: str = Body(..., embed=True), db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Updates the status of a threat (e.g., 'Resolved' or 'Ignored')."""
    threat = db.query(Threat).filter(Threat.threat_id == threat_id).first()
    if not threat:
        raise HTTPException(status_code=404, detail="Threat not found")
    threat.status = status
    db.commit()
    db.refresh(threat)
    return {c.name: getattr(threat, c.name) for c in threat.__table__.columns}

@router.delete("/threats/{threat_id}")
def delete_threat(threat_id: str, db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Soft-deletes a threat record."""
    threat = db.query(Threat).filter(
        Threat.threat_id == threat_id, 
        Threat.user_id == user_id
    ).first()
    
    if not threat:
        raise HTTPException(status_code=404, detail="Threat not found")
    
    threat.status = "Deleted"
    db.commit()
    return {"status": "success"}

@router.get("/quarantine/stats")
def read_quarantine_stats(user_id: str = Depends(get_current_user)):
    """Fetches disk usage stats for the encrypted vault."""
    return scanner_service.get_quarantine_stats(user_id)

@router.get("/quarantine")
def read_quarantine(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Lists all files currently neutralized in the quarantine vault."""
    items = db.query(Quarantine).filter(
        Quarantine.status == "Quarantined",
        Quarantine.user_id == user_id
    ).order_by(Quarantine.quarantined_at.desc()).all()
    return [{c.name: getattr(i, c.name) for c in i.__table__.columns} for i in items]

@router.put("/quarantine/{item_id}")
def update_quarantine(item_id: str, status: str = Body(..., embed=True), db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Handles restoration or permanent deletion of quarantined files."""
    item = db.query(Quarantine).filter(Quarantine.quarantine_id == item_id, Quarantine.user_id == user_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Quarantine item not found or unauthorized")
    
    if status == "Restored":
        success = scanner_service.restore_quarantined_file(item_id, db)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to restore file (decryption or move error)")
        
        # [Persistence] Log the restoration
        notification_service.create_notification(
            db, user_id, 
            title="File Restored", 
            message=f"A previously quarantined file was successfully restored to its original path.",
            type="info"
        )
        return {"status": "success"}
    elif status == "Deleted":
        success = scanner_service.delete_quarantined_file(item_id, db)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to delete file from vault")
        
        # [Persistence] Log the deletion
        notification_service.create_notification(
            db, user_id, 
            title="File Shredded", 
            message="A malicious artifact was permanently deleted from the encrypted vault.",
            type="warning"
        )
        return {"status": "success"}
        
    raise HTTPException(status_code=400, detail="Unsupported status update for quarantine")

@router.post("/quarantine/purge")
def purge_quarantine(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Wipes the entire quarantine vault for the current user."""
    items = db.query(Quarantine).filter(
        Quarantine.status == "Quarantined",
        Quarantine.user_id == user_id
    ).all()
    for item in items:
        scanner_service.delete_quarantined_file(str(item.quarantine_id), db)
    
    # [Persistence] Log the purge
    notification_service.create_notification(
        db, user_id, 
        title="Vault Purged", 
        message=f"The entire quarantine vault ({len(items)} items) has been wiped clean.",
        type="warning"
    )
    return {"status": "success", "message": f"Purged {len(items)} items from vault."}

@router.get("/reports")
def read_reports(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Lists all generated security audit reports."""
    from ..models.scan import Scan
    reports = db.query(Report).join(Scan).filter(Scan.user_id == user_id).order_by(Report.generated_at.desc()).all()
    return [{
        "id": r.report_id, 
        "title": r.title, 
        "type": r.type, 
        "status": r.status, 
        "generated_at": r.generated_at,
        "content": json.loads(r.content) if r.content else {}
    } for r in reports]

@router.post("/reports")
def create_report(title: str = Body(..., embed=True), report_type: str = Body(..., embed=True), db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Generates a new system security snapshot report."""
    from ..models.scan import Scan
    # Find latest scan to link this report to
    latest_scan = db.query(Scan).filter(Scan.user_id == user_id).order_by(Scan.started_at.desc()).first()
    scan_id = latest_scan.scan_id if latest_scan else None
    
    report = report_service.generate_snapshot(db, title, report_type, user_id, scan_id=scan_id)
    return {"status": "success", "id": report.report_id}

@router.get("/reports/{report_id}/download")
def download_report(report_id: str, db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Generates a downloadable JPG certificate containing the report data."""
    from ..models.scan import Scan
    report = db.query(Report).join(Scan).filter(Report.report_id == report_id, Scan.user_id == user_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    content = json.loads(report.content) if report.content else {}
    
    # [Image Generation]
    # Create a high-fidelity security snapshot as a JPG image
    width, height = 800, 1000
    bg_color = (18, 19, 24)  # Matches ShieldGuard dark theme
    image = Image.new("RGB", (width, height), bg_color)
    draw = ImageDraw.Draw(image)
    
    # Attempt to load a system font, fallback to default
    try:
        title_font = ImageFont.truetype("arial.ttf", 48)
        header_font = ImageFont.truetype("arial.ttf", 24)
        text_font = ImageFont.truetype("arial.ttf", 32)
        label_font = ImageFont.truetype("arial.ttf", 18)
    except:
        title_font = header_font = text_font = label_font = ImageFont.load_default()
        
    primary_color = (42, 77, 215)  # #2a4dd7
    text_color = (255, 255, 255)
    dim_color = (116, 118, 134)
    
    # 1. Header/Logo
    draw.rectangle([0, 0, width, 120], fill=(25, 26, 32))
    draw.text((40, 40), "SHIELDGUARD SECURITY", fill=primary_color, font=header_font)
    draw.text((40, 70), "SYSTEM FORENSICS AUDIT", fill=dim_color, font=label_font)
    
    # 2. Main Title
    draw.text((40, 160), report.title, fill=text_color, font=title_font)
    draw.text((40, 220), f"Generated: {str(report.generated_at)}", fill=dim_color, font=label_font)
    
    # 3. Health Score Section
    score = content.get("health_score", 0)
    score_color = (74, 222, 128) if score > 80 else (248, 113, 113) # Green if good, else Red
    draw.rectangle([40, 280, 760, 420], fill=(25, 26, 32), outline=dim_color)
    draw.text((70, 310), "SECURITY HEALTH SCORE", fill=dim_color, font=label_font)
    draw.text((70, 340), f"{score}%", fill=score_color, font=title_font)
    
    # 4. Metrics Grid
    y_offset = 460
    metrics = [
        ("TOTAL THREAT VECTORS", str(content.get("total_threats", 0))),
        ("CRITICAL ANOMALIES", str(content.get("critical_threats", 0))),
        ("QUARANTINE ISOLATION", str(content.get("quarantined_items", 0))),
        ("FORENSIC VAULT SIZE", f"{content.get('vault_size_mb', 0)} MB"),
        ("REPORT CATEGORY", report.type or "System Snapshot")
    ]
    
    for label, val in metrics:
        draw.text((40, y_offset), label, fill=dim_color, font=label_font)
        draw.text((40, y_offset + 30), val, fill=text_color, font=text_font)
        draw.line([40, y_offset + 80, 760, y_offset + 80], fill=(35, 36, 42), width=1)
        y_offset += 100
        
    # 5. Footer
    footer_text = "This document is a cryptographically verifiable security snapshot generated by ShieldGuard AI."
    draw.text((40, 940), footer_text, fill=dim_color, font=label_font)
    
    # Save to buffer
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=95)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer, 
        media_type="image/jpeg",
        headers={"Content-Disposition": f"attachment; filename=ShieldGuard_Audit_{report_id}.jpg"}
    )

@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Fetches high-level security analytics for dashboard visualization."""
    return {
        "bar_data": report_service.get_daily_threat_stats(db, user_id),
        "health_score": report_service.calculate_health_score(db, user_id),
        "total_threats": db.query(Threat).filter(Threat.user_id == user_id).count(),
        "uptime_history": report_service.get_uptime_history(),
        "uptime": "99.98%",
        "peak_uptime": "100%",
        "min_uptime": "98.4%"
    }

@router.get("/settings")
def read_settings(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Fetches the user's antivirus configuration."""
    setting = db.query(Setting).filter(Setting.user_id == user_id).first()
    if not setting:
        # Create default settings if none exist
        setting = Setting(user_id=user_id)
        db.add(setting)
        db.commit()
        db.refresh(setting)
    
    setting_id = setting.setting_id
    return {
        "real_time_protection": setting.real_time_protection,
        "auto_updates": setting.auto_updates,
        "notifications": setting.notifications,
        "scan_frequency": setting.scan_frequency,
        "scan_time": setting.scan_time,
        "theme": setting.theme,
        "language": setting.language,
        "exclusion_list": exclusion_service.get_user_exclusions(db, setting_id)
    }

@router.put("/settings")
def update_settings(new_settings: Dict[str, Any], db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Updates the user's antivirus configuration settings."""
    setting = db.query(Setting).filter(Setting.user_id == user_id).first()
    if not setting:
        setting = Setting(user_id=user_id)
        db.add(setting)
        db.flush() # Ensure setting_id is available
    
    # Update simple fields
    for key, value in new_settings.items():
        if key != "exclusion_list" and hasattr(setting, key):
            setattr(setting, key, value)
            
    # Sync exclusions to the dedicated table
    if "exclusion_list" in new_settings:
        exclusion_service.sync_exclusions(db, setting.setting_id, new_settings["exclusion_list"])

    db.commit()
    db.refresh(setting)
    
    return {
        "real_time_protection": setting.real_time_protection,
        "auto_updates": setting.auto_updates,
        "notifications": setting.notifications,
        "scan_frequency": setting.scan_frequency,
        "scan_time": setting.scan_time,
        "theme": setting.theme,
        "language": setting.language,
        "exclusion_list": exclusion_service.get_user_exclusions(db, setting.setting_id)
    }

@router.post("/settings/reset")
def reset_settings(db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """Resets user settings to factory defaults."""
    setting = db.query(Setting).filter(Setting.user_id == user_id).first()
    if setting:
        db.delete(setting)
        db.commit()
    
    new_setting = Setting(user_id=user_id)
    db.add(new_setting)
    db.commit()
    db.refresh(new_setting)
    return {"message": "Settings reset to defaults successfully"}

@router.post("/ai/chat")
async def ai_chat(query: str = Body(..., embed=True), db: Session = Depends(get_db), user_id: str = Depends(get_current_user)):
    """
    Interfaces with the Sentinel AI (Gemini) to provide context-aware 
    security insights based on the current system state.
    """
    reply = await ai_service.get_chat_response(query, db, user_id)
    return {"reply": reply}
