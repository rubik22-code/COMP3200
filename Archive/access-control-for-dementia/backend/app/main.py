from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routes import auth, privacy, caregivers, users, patients, notifications
from .utils.db import engine
from .models.base import Base

app = FastAPI(title="Dementia Care Access Control")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth.router, prefix="/api")
app.include_router(privacy.router, prefix="/api")
app.include_router(caregivers.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(patients.router, prefix="/api")
app.include_router(notifications.router, prefix="/api", tags=["notifications"])

# Initialise database schema
Base.metadata.create_all(bind=engine)