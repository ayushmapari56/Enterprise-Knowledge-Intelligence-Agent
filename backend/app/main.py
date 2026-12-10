from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.agent.router import router as agent_router
from app.analytics.router import router as analytics_router
from app.auth.models import User
from app.auth.router import router as auth_router
from app.auth.security import hash_password
from app.database import Base, SessionLocal, engine
from app.ingestion.router import router as ingestion_router
import app.models  # noqa: F401


def ensure_query_log_columns():
    """Safely add RAG Triad columns to an existing SQLite query_logs table without data loss."""
    inspector = inspect(engine)
    if "query_logs" not in inspector.get_table_names():
        return

    existing_cols = {col["name"] for col in inspector.get_columns("query_logs")}
    migrations = {
        "refused": "BOOLEAN NOT NULL DEFAULT 0",
        "context_relevance": "FLOAT NOT NULL DEFAULT 0.0",
        "groundedness": "FLOAT NOT NULL DEFAULT 0.0",
        "answer_relevance": "FLOAT NOT NULL DEFAULT 0.0",
    }

    with engine.begin() as conn:
        for col_name, col_def in migrations.items():
            if col_name not in existing_cols:
                conn.execute(text(f"ALTER TABLE query_logs ADD COLUMN {col_name} {col_def}"))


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
    ensure_query_log_columns()
    seed_default_users()
    yield


app = FastAPI(
    title="Enterprise Knowledge Intelligence Agent API",
    description="RAG-powered SOP and technical documentation assistant with verifiable citations.",
    version="0.9.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred."},
    )


app.include_router(auth_router)
app.include_router(ingestion_router)
app.include_router(agent_router)
app.include_router(analytics_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["System"])
def root_info():
    return {
        "service": "Enterprise Knowledge Intelligence Agent API",
        "version": "0.9.0",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": "Enterprise Knowledge Intelligence Agent",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }