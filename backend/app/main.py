from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agent.router import router as agent_router
from app.auth.models import User
from app.auth.router import router as auth_router
from app.auth.security import hash_password
from app.database import Base, SessionLocal, engine
from app.ingestion.router import router as ingestion_router
import app.models  # noqa: F401


def seed_default_users():
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            admin_user = User(
                full_name="System Admin",
                email="admin@company.com",
                hashed_password=hash_password("admin123"),
                role="admin",
            )
            employee_user = User(
                full_name="Engineering Staff",
                email="employee@company.com",
                hashed_password=hash_password("employee123"),
                role="employee",
            )
            db.add_all([admin_user, employee_user])
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_default_users()
    yield


app = FastAPI(
    title="Enterprise Knowledge Intelligence Agent API",
    description="RAG-powered SOP and technical documentation assistant with verifiable citations.",
    version="0.7.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(ingestion_router)
app.include_router(agent_router)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": "Enterprise Knowledge Intelligence Agent",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }