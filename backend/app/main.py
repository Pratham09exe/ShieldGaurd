"""
ShieldGuard Backend Entry Point
-------------------------------
This file initializes the FastAPI application, sets up the database, 
configures security (CORS), and registers the API routers.
"""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .core.config import settings # trigger reload
from .core.database import engine, Base
from . import models  # Ensure models are imported for create_all
import logging

# Configure global logging to track application events and errors
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# [Database Initialization]
# This block attempts to create all tables in the database
# based on the models defined in the application.
try:
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables verified and initialized.")
except Exception as e:
    logger.critical(f"FATAL: Database initialization failed! Details: {e}")
    # Force exit or raise to ensure server doesn't start in broken state
    raise e

from contextlib import asynccontextmanager
from .services.monitor_service import monitor_service
from .services.schedule_service import schedule_service

# [App Lifespan Management]
# This function handles code that runs when the server starts and stops.
# It starts the real-time file monitor and the automated scan scheduler.
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup logic
    monitor_service.start()
    schedule_service.start()
    yield
    # Shutdown logic
    monitor_service.stop()
    schedule_service.stop()

# Initialize the FastAPI app with the defined lifespan and project name
app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

# [CORS Configuration]
# Cross-Origin Resource Sharing (CORS) allows the React frontend (on a different port)
# to communicate securely with this backend.
origins = settings.CORS_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS, # Securely restricted to known frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# [Global Exception Handler]
# Catches any unhandled errors in the app and returns a JSON response
# instead of a raw server error, improving API stability and debugging.
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Global exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal Server Error", "message": str(exc)},
    )

from .routers import auth, data, system

# [Router Registration]
# Splits the API into logical modules:
# - auth: User login/registration
# - data: Dashboard stats and threat logs
# - system: Core security actions (scanning, quarantine)
app.include_router(auth.router)
app.include_router(data.router)
app.include_router(system.router)

@app.get("/")
async def root():
    """Health check endpoint to verify the backend is running."""
    return {"message": "Welcome to ShieldGuard API with MySQL backend"}
