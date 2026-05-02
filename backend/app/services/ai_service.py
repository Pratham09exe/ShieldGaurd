import google.generativeai as genai
from sqlalchemy.orm import Session
from ..models import Threat, Scan, Quarantine
from ..core.config import settings
import json

class AIService:
    """
    AIService handles the integration with Google Gemini.
    It constructs a context-aware prompt by pulling real data from the database
    so the AI knows exactly what's happening on the user's system.
    """
    
    def __init__(self):
        if settings.GEMINI_API_KEY:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
        else:
            self.model = None

    def get_system_context(self, db: Session, user_id: str) -> str:
        """Collects current security state to feed into the AI prompt."""
        active_threats = db.query(Threat).filter(Threat.user_id == user_id, Threat.status == "Active").all()
        quarantined_count = db.query(Quarantine).filter(Quarantine.user_id == user_id, Quarantine.status == "Quarantined").count()
        last_scan = db.query(Scan).filter(Scan.user_id == user_id).order_by(Scan.started_at.desc()).first()
        
        threat_list = [f"- {t.title} ({t.severity} severity) detected at {t.detected_at}" for t in active_threats]
        
        context = f"""
        Current System State for ShieldGuard:
        - Active Threats: {len(active_threats)}
        - Quarantined Files: {quarantined_count}
        - Last Scan Status: {last_scan.status if last_scan else 'No scans yet'}
        - Last Scan Scanned Count: {last_scan.scanned_count if last_scan else 0}
        
        Active Threat Details:
        {chr(10).join(threat_list) if threat_list else "No active threats detected."}
        
        System Partition: D:/ (Primary focus)
        System Partition: C:/ (Protected/Restricted)
        """
        return context

    async def get_chat_response(self, query: str, db: Session, user_id: str) -> str:
        """Generates a smart response using Gemini and system context."""
        if not settings.GEMINI_API_KEY:
            return "I am currently running in 'Offline Mode' because no Gemini API key is configured. Please add your key to the .env file to enable full neural intelligence."

        context = self.get_system_context(db, user_id)
        
        prompt = f"""
        You are 'Sentinel AI', the high-level security core of the ShieldGuard antivirus platform.
        Your goal is to assist the user in managing their system security.
        
        {context}
        
        User Question: {query}
        
        Instructions:
        1. Be professional, concise, and security-focused.
        2. Use the provided context to give specific advice about their threats.
        3. If threats are found, explain the risk and suggest actions (Quarantine/Delete).
        4. If the user asks about C: drive, remind them it is excluded from scans for stability.
        5. Use a technical yet helpful tone.
        """
        
        # Use the high-performance models supported by your API key
        models_to_try = ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']
        last_error = ""

        for model_name in models_to_try:
            try:
                print(f"DEBUG: Attempting to use model: {model_name}")
                genai.configure(api_key=settings.GEMINI_API_KEY)
                temp_model = genai.GenerativeModel(model_name)
                response = temp_model.generate_content(prompt)
                
                # If we get here, the model worked! Update the main model for future use.
                self.model = temp_model
                return response.text
            except Exception as e:
                last_error = str(e)
                print(f"DEBUG: Model {model_name} failed: {last_error}")
                continue

        return f"I encountered a neural synchronization error across all models. Last error: {last_error[:100]}..."

# Singleton instance
ai_service = AIService()
