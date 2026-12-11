import os
import sys
import tempfile
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Ensure backend/app is importable regardless of working directory
ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Configure isolated temporary SQLite + ChromaDB paths before app initialization
_TEST_TMP_DIR = tempfile.mkdtemp(prefix="ekia_pytest_")
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(_TEST_TMP_DIR) / 'test_ekia.db').as_posix()}"
os.environ["CHROMA_PERSIST_DIR"] = str(Path(_TEST_TMP_DIR) / "test_chroma_db")

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def admin_headers(client):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@company.com", "password": "admin123"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture(scope="session")
def employee_headers(client):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "employee@company.com", "password": "employee123"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}