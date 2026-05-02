# 🛡️ ShieldGuard: Advanced Endpoint Security Platform

ShieldGuard is a modern, full-stack cybersecurity dashboard and antivirus solution. It provides real-time threat detection, advanced heuristic analysis, and a secure neutralization system (Vault) to protect endpoints from malicious software.

---

## 🚀 Key Features

### 🔍 Advanced Detection Engine
*   **Signature Matching**: Uses SHA256 hashing to identify known malicious files against a local database.
*   **Behavioral Heuristics**: Calculates **Shannon Entropy** to detect packed or encrypted zero-day malware.
*   **PE (Portable Executable) Inspection**: Deep analysis of Windows binary headers to identify suspicious RWX (Read-Write-Execute) sections.
*   **YARA Pattern Matching**: Scans binary contents for known malicious strings and behavior patterns.
*   **Persistence Scanning**: Monitors Windows Registry startup keys and Scheduled Tasks for survival mechanisms.

### 🛡️ Neutralization & Quarantine (The Vault)
*   **AES-128 Encryption**: Malicious files are encrypted using the **Fernet** algorithm before being moved.
*   **Secure Isolation**: Files in the `Quarantine/` folder are neutralized and cannot be executed by the OS.
*   **Safe Restoration**: Only authorized users can "unvault" files back to their original locations.

### 📡 Real-Time Protection
*   **Live Monitoring**: Powered by the **Watchdog** library to detect filesystem events (creation/modification) instantly.
*   **SSE (Server-Sent Events)**: Provides a real-time, low-latency data stream for scanning progress and threat alerts.

### 🤖 AI Security Assistant
*   **Gemini Integration**: An interactive chatbot powered by the **Google Gemini API** that provides context-aware security advice based on detected threats and system logs.

---

## 🛠️ Technology Stack

### Backend
*   **Framework**: FastAPI (Python)
*   **ORM**: SQLAlchemy
*   **Security**: PyJWT, Fernet (Cryptography)
*   **Analysis**: PEfile, Yara-python, Psutil
*   **Monitoring**: Watchdog

### Frontend
*   **Framework**: React 18 + Vite
*   **Styling**: Tailwind CSS v4
*   **State Management**: React Hooks & Context API
*   **Charts**: Recharts

---

## 📂 Project Structure

```
ShieldGuard/
├── backend/                # FastAPI Application
│   ├── app/
│   │   ├── core/           # Config, Security, DB setup
│   │   ├── models/         # Database Models
│   │   ├── routers/        # API Endpoints
│   │   └── services/       # Core Engine (Scanner, Monitor, AI)
│   └── .env                # Backend Secrets
├── frontend/               # React Application
│   ├── src/
│   │   ├── components/     # UI Components
│   │   ├── lib/            # API & Context
│   │   └── pages/          # Dashboard, Quarantine, AI Assistant
│   └── .env                # Frontend Config
└── Quarantine/             # Encrypted storage for threats
```

---

## ⚙️ Setup & Installation

### Prerequisites
*   Node.js (v18+)
*   Python (v3.9+)
*   PostgreSQL or MySQL (Optional, defaults to SQLite if configured)

### 1. Backend Setup
1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Create and activate a virtual environment:
    ```bash
    python -m venv venv
    .\venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Configure the `.env` file (copy from `.env.example` if available):
    ```env
    JWT_SECRET_KEY=your_secret_key
    DATABASE_URL=sqlite:///./shieldguard.db
    GEMINI_API_KEY=your_gemini_key
    QUARANTINE_VAULT_KEY=your_fernet_key
    ```
5.  Start the backend server:
    ```bash
    uvicorn app.main:app --reload
    ```

### 2. Frontend Setup
1.  Navigate to the frontend directory:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Configure the `.env` file:
    ```env
    VITE_API_URL=http://localhost:8000
    VITE_GEMINI_API_KEY=your_gemini_key
    ```
4.  Start the development server:
    ```bash
    npm run dev
    ```

---

## 📊 Dashboard Overview
*   **Health Score**: Real-time calculation of system safety.
*   **Threat Log**: Interactive table for managing detected malware.
*   **Quarantine Vault**: Secure interface for file management.
*   **AI Chat**: Real-time consultations with the security advisor.

---

## ⚖️ License
This project is for educational and security research purposes. Use responsibly.