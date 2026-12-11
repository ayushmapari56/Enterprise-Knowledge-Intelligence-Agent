# Enterprise Knowledge Intelligence Agent (EKIA)

A full-stack, audit-grade Retrieval-Augmented Generation (RAG) platform that enables engineering, security, and operations teams to query Standard Operating Procedures (SOPs) and architecture documents with **verifiable page-level citations**, **zero-hallucination evidence gating**, and **real-time RAG Triad telemetry**.

---

## Core Capabilities

* **Hybrid Contextual Retrieval:** Combines **BM25 lexical search** with **dense vector embeddings (ChromaDB)** over document chunks enriched with Contextual Retrieval headers (`Document`, `Department`, `Section`, `Page`).
* **Jev System-One Guardrail & Routing:** Evaluates query complexity (`single_doc_lookup`, `multi_doc_synthesis`, `out_of_scope_refusal`) and enforces an evidence-sufficiency threshold before LLM synthesis—blocking fabricated answers on out-of-scope queries.
* **Verifiable Page-Level Citations:** Synthesizes responses via **Gemini** with inline `[filename, Page X]` badges mapped to verbatim source snippets in a split-screen **Evidence Viewer**.
* **Live RAG Triad Evaluation & Audit Trail:** Computes **Context Relevance**, **Groundedness (Faithfulness)**, and **Answer Relevance** on every query and persists full audit logs and human feedback (`Accurate` / `Needs Review`) in **SQLite**.
* **Role-Based Access Control (RBAC):** Secures all endpoints with **JWT Bearer authentication**, restricting SOP ingestion and deletion to **Admins** while granting **Employees** read/query and personal audit access.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["React + Vite + Tailwind Frontend"]
        Login["JWT Auth & RBAC Shell"]
        AdminUI["Knowledge Base Admin Panel"]
        ChatUI["Split-Screen Assistant & Evidence Viewer"]
        AuditUI["RAG Triad Audit Dashboard"]
    end

    subgraph API["FastAPI Backend (/api/v1)"]
        Auth["Auth & RBAC Middleware (JWT)"]
        Ingest["Document Ingestion Router (.pdf / .md)"]
        Retriever["Hybrid Retriever (BM25 + Dense Vector)"]
        Jev["Jev System-One Evidence Gate"]
        Synth["Gemini Citation Synthesizer & RAG Triad Scorer"]
        Audit["Feedback & Analytics Router"]
    end

    subgraph Storage["Persistent Storage"]
        Chroma[("ChromaDB Vector Store")]
        SQLite[("SQLite Metadata & Audit DB")]
    end

    Login --> Auth
    AdminUI -->|"POST / DELETE /documents"| Auth --> Ingest
    Ingest -->|"Contextual Chunks"| Chroma
    Ingest -->|"Doc Metadata & SHA/Filename Guard"| SQLite

    ChatUI -->|"POST /query/ask"| Auth --> Retriever
    Retriever <-->|"Hybrid Search"| Chroma
    Retriever --> Jev
    Jev -->|"Insufficient Evidence"| ChatUI
    Jev -->|"Verified Context"| Synth
    Synth -->|"Cited Answer + Triad Scores"| ChatUI
    Synth -->|"Persist Query Telemetry"| SQLite

    ChatUI -->|"POST /feedback"| Audit --> SQLite
    AuditUI -->|"GET /analytics/history"| Auth --> Audit
```

---

## Repository Structure

```text
JD_Winter/
├── backend/
│   ├── app/
│   │   ├── agent/          # Jev evidence gate, Gemini citation synthesis & RAG Triad scorer
│   │   ├── analytics/      # Human feedback & audit history endpoints
│   │   ├── auth/           # JWT issuance, password hashing & Admin/Employee RBAC guards
│   │   ├── ingestion/      # .pdf/.md parser, contextual chunker & ChromaDB indexer
│   │   ├── retrieval/      # Hybrid BM25 + dense vector search engine
│   │   ├── config.py       # Environment & threshold settings
│   │   ├── database.py     # SQLAlchemy engine & session lifecycle
│   │   ├── main.py         # FastAPI application entrypoint & CORS setup
│   │   └── models.py       # SQLite ORM models (Users, Documents, QueryLogs, Feedback)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── verify_backend.py   # End-to-end 9-endpoint smoke test script
├── frontend/
│   ├── src/
│   │   ├── api/            # Centralized Bearer fetch wrapper (client.js)
│   │   ├── components/     # LoginPage, Navbar, KnowledgeAssistant, AdminDocumentsPanel, AnalyticsAuditPanel
│   │   └── context/        # JWT session persistence (AuthContext.jsx)
│   ├── Dockerfile          # Multi-stage Node build + Nginx runtime
│   └── nginx.conf
├── sample_docs/            # Seed SOPs (incident_response_sop.md, api_architecture_guide.md)
├── tests/
│   ├── conftest.py         # Isolated temporary SQLite + ChromaDB test fixtures
│   ├── golden_eval_dataset.json
│   ├── test_auth_and_ingestion.py  # TC-01 to TC-05 (Auth, RBAC, Ingestion lifecycle)
│   └── test_rag_evaluation.py      # TC-06 to TC-10 (Golden RAG Triad, Jev refusals, Audit logs)
├── .harness/
│   └── pipeline.yaml       # Harness CI pipeline (Pytest, React build, Docker Compose check)
├── docker-compose.yml      # Full-stack container orchestration with persistent volumes
├── pytest.ini
└── AI_USAGE_LOG.md
```

---

## Quickstart Guide

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root and set your keys:

```bash
cp .env.example .env
```

Required variables in `.env`:

```env
GEMINI_API_KEY=your_google_gemini_api_key
JWT_SECRET_KEY=replace-with-a-strong-random-secret
DATABASE_URL=sqlite:///./enterprise_knowledge.db
CHROMA_PERSIST_DIR=./chroma_db
ENVIRONMENT=development
```

---

### Option A: Run with Docker Compose (Recommended)

Build and launch both the FastAPI backend (`:8000`) and Nginx-served React frontend (`:3000`):

```bash
docker compose up --build -d
```

* **Frontend UI:** `http://localhost:3000`
* **Backend Swagger Docs:** `http://localhost:8000/docs`
* **Stop Services:** `docker compose down`

---

### Option B: Run Locally for Development

**1. Start the FastAPI Backend (`http://127.0.0.1:8000`):**

```bash
cd backend
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1 | macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**2. Start the React Frontend (`http://localhost:5173`):**

```bash
cd frontend
npm install
npm run dev
```

---

## Demo Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@company.com` | `admin123` | Upload/delete SOPs, query assistant, view org-wide audit logs |
| **Employee** | `employee@company.com` | `employee123` | Query assistant, submit accuracy feedback, view personal audit logs |

---

## Authenticated REST API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Service liveness and environment check |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and issue JWT Bearer token |
| `GET` | `/api/v1/auth/me` | Authenticated | Return active user profile and role |
| `POST` | `/api/v1/documents/upload` | **Admin Only** | Parse `.pdf`/`.md` SOP (max 10 MB) and index contextual chunks |
| `GET` | `/api/v1/documents` | Authenticated | List all indexed SOPs with page and chunk counts |
| `DELETE` | `/api/v1/documents/{doc_id}` | **Admin Only** | Remove document metadata and ChromaDB vector chunks |
| `POST` | `/api/v1/query/ask` | Authenticated | Run Hybrid RAG + Jev Gate + Gemini citation synthesis |
| `POST` | `/api/v1/feedback` | Authenticated | Log `accurate` or `needs_review` human feedback for a query |
| `GET` | `/api/v1/analytics/history` | Authenticated | Retrieve RAG Triad metrics and query audit history |

---

## Automated Testing & CI Pipeline

Run the full 10-case `pytest` evaluation suite (`TC-01` through `TC-10`) against isolated temporary SQLite and ChromaDB instances:

```bash
pytest -v
```

* **`TC-01` – `TC-05` (`tests/test_auth_and_ingestion.py`):** JWT login/session validation, Employee `403` RBAC enforcement, Admin SOP ingestion, `409` duplicate filename & `400` file extension guards, and document deletion cleanup.
* **`TC-06` – `TC-10` (`tests/test_rag_evaluation.py`):** Single-doc RCA policy lookup, multi-doc SEV-1 + API Gateway synthesis, exact `kubectl` command extraction, out-of-scope Jev refusal (`groundedness = 1.0`), and feedback/analytics audit persistence.

All 10 test cases, the React production bundle build, and Docker Compose validation are automated in **`.harness/pipeline.yaml`**.