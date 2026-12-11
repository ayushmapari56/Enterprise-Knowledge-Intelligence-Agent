<div align="center">

# Enterprise Knowledge Intelligence Agent (EKIA)

**Audit-Grade Retrieval-Augmented Generation (RAG) with Hybrid Contextual Search, Evidentiary Gating, Verifiable Citations, and Live RAG Triad Telemetry**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18%2B-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](docker-compose.yml)
[![CI Pipeline](https://img.shields.io/badge/Harness_CI-Automated-00ADE4?logo=harness&logoColor=white)](.harness/pipeline.yaml)
[![Tests](https://img.shields.io/badge/Pytest-10%2F10_Passing-2EA44F?logo=pytest&logoColor=white)](tests/)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Capabilities](#key-capabilities)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Configuration](#environment-configuration)
  - [Option A: Containerized Deployment (Docker Compose)](#option-a-containerized-deployment-docker-compose)
  - [Option B: Local Development Setup](#option-b-local-development-setup)
- [Authentication & Demo Accounts](#authentication--demo-accounts)
- [REST API Reference](#rest-api-reference)
- [Evaluation Suite & CI/CD Pipeline](#evaluation-suite--cicd-pipeline)
- [Security & Resilience Architecture](#security--resilience-architecture)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**Enterprise Knowledge Intelligence Agent (EKIA)** is a full-stack enterprise knowledge platform engineered to eliminate LLM hallucinations in high-compliance operational environments (SRE runbooks, security policies, and system architecture standards).

Unlike naive RAG pipelines that pass unverified context directly to a language model, EKIA enforces a multi-stage verification workflow: **contextual chunk enrichment** at ingestion, **Reciprocal Rank Fusion (RRF)** combining lexical BM25 and dense vector embeddings, a deterministic **Jev System-One evidentiary gate** that halts generation when source support is insufficient, **page-level verbatim citations**, and **real-time RAG Triad scoring** persisted to an immutable audit ledger.

---

## Key Capabilities

- **Contextual Hybrid Retrieval:** Enriches `.pdf` and `.md` chunks with structural metadata headers (`Document`, `Department`, `Section`, `Page`) prior to indexing in **ChromaDB**, fusing dense semantic similarity with **BM25** exact-term matching (critical for CLI commands, error codes, and SLA thresholds).
- **Jev System-One Evidentiary Gate:** Classifies query complexity (`single_doc_lookup`, `multi_doc_synthesis`, `out_of_scope`) and evaluates retrieval confidence before invoking the LLM—returning a deterministic refusal when enterprise documentation lacks supporting evidence.
- **Verifiable Page-Level Citations:** Maps every generated claim to inline `[filename, Page X]` badges backed by exact verbatim excerpts inside a split-screen **Evidence Viewer**.
- **Fault-Tolerant LLM Synthesis:** Integrates **Google Gemini** with structured JSON schema validation, exponential backoff retries on transient `503`/`429` upstream spikes, and an automatic deterministic extractive fallback for uninterrupted availability and offline CI execution.
- **Live RAG Triad Telemetry & Audit Ledger:** Scores every interaction across **Context Relevance**, **Groundedness (Faithfulness)**, and **Answer Relevance**, pairing automated metrics with human-in-the-loop feedback (`Accurate` / `Needs Review`) in **SQLite**.
- **Role-Based Access Control (RBAC):** Enforces JWT Bearer authentication across all `/api/v1` endpoints, restricting knowledge base mutations to **Admins** while granting **Employees** query, citation inspection, feedback, and personal audit capabilities.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["React + Vite + Tailwind CSS Frontend"]
        AuthUI["JWT Auth & RBAC Shell"]
        AdminUI["Knowledge Base Manager (Admin)"]
        ChatUI["Split-Screen Assistant & Evidence Viewer"]
        AuditUI["RAG Triad Telemetry & Audit Dashboard"]
    end

    subgraph Backend["FastAPI Application Layer (/api/v1)"]
        Security["JWT & Role Guard Middleware"]
        Ingestion["SOP Parser & Contextual Chunker (.pdf / .md)"]
        Hybrid["Hybrid Retriever (BM25 + Dense Vector + RRF)"]
        JevGate["Jev System-One Evidentiary Gate"]
        Synthesizer["Gemini Schema Synthesizer + 503 Extractive Fallback"]
        Evaluator["Live RAG Triad Scorer & Feedback Service"]
    end

    subgraph Persistence["Persistent Storage Layer"]
        Chroma[("ChromaDB Vector Store")]
        SQLite[("SQLite Metadata, RBAC & Audit Ledger")]
    end

    AuthUI --> Security
    AdminUI -->|"POST / DELETE /documents"| Security --> Ingestion
    Ingestion -->|"Contextual Embeddings"| Chroma
    Ingestion -->|"Document Registry"| SQLite

    ChatUI -->|"POST /query/ask"| Security --> Hybrid
    Hybrid <-->|"Semantic + Lexical Search"| Chroma
    Hybrid --> JevGate
    JevGate -->|"Insufficient Evidence (Refusal)"| ChatUI
    JevGate -->|"Verified Evidence"| Synthesizer
    Synthesizer -->|"Cited Answer + Verbatim Snippets"| Evaluator
    Evaluator -->|"Telemetry & Audit Log"| SQLite
    Evaluator -->|"AskResponse Payload"| ChatUI

    ChatUI -->|"POST /feedback"| Evaluator
    AuditUI -->|"GET /analytics/history"| Security --> Evaluator
```

---

## Technology Stack

| Layer | Technology | Role in Architecture |
| :--- | :--- | :--- |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 | Async REST API, strict schema validation, OpenAPI docs |
| **LLM & Guardrails** | Google GenAI SDK (`gemini-2.5-flash-lite`), Custom Jev Gate | Structured citation synthesis, evidentiary gating, 503 fallback |
| **Retrieval Engine** | ChromaDB, `rank-bm25`, Reciprocal Rank Fusion (RRF) | Hybrid dense semantic + exact lexical search |
| **Document Parsing** | PyMuPDF (`fitz`), Custom Markdown Section Chunker | Page-aware text extraction with contextual headers |
| **Database & Auth** | SQLite, SQLAlchemy ORM, `python-jose` (JWT), `passlib` (bcrypt) | User RBAC, document metadata, RAG Triad audit persistence |
| **Frontend UI** | React, Vite, Tailwind CSS, Lucide Icons, Nginx | Split-screen citation viewer, admin console, audit analytics |
| **Testing & DevOps** | Pytest, HTTPX, Docker, Docker Compose, Harness CI | Automated 10-case acceptance suite, multi-stage builds, CI/CD |

---

## Repository Structure

```text
.
├── .harness/
│   └── pipeline.yaml                  # Harness CI pipeline (Pytest, React build, Compose check)
├── backend/
│   ├── app/
│   │   ├── agent/
│   │   │   ├── jev_gate.py            # Query complexity router & evidentiary refusal gate
│   │   │   ├── prompts.py             # Grounding system instructions & Pydantic schemas
│   │   │   └── router.py              # /api/v1/query/ask orchestration & 503 retry/fallback
│   │   ├── analytics/
│   │   │   ├── evaluator.py           # RAG Triad (Context, Groundedness, Answer) computation
│   │   │   └── router.py              # /api/v1/feedback & /api/v1/analytics/history endpoints
│   │   ├── auth/
│   │   │   ├── models.py              # User ORM model & role definitions
│   │   │   ├── router.py              # /api/v1/auth/login & /api/v1/auth/me endpoints
│   │   │   └── security.py            # JWT token signing, verification & RBAC dependencies
│   │   ├── ingestion/
│   │   │   ├── parser.py              # Page-aware .pdf & .md section extractor
│   │   │   ├── router.py              # /api/v1/documents upload, list & delete endpoints
│   │   │   └── vector_store.py        # Contextual chunk builder & ChromaDB persistence
│   │   ├── retrieval/
│   │   │   └── hybrid_search.py       # Dense vector + BM25 Reciprocal Rank Fusion retriever
│   │   ├── config.py                  # Centralized environment configuration
│   │   ├── database.py                # SQLAlchemy engine, session factory & default seeding
│   │   ├── main.py                    # FastAPI app initialization, CORS & router registration
│   │   └── models.py                  # Document, QueryLog & Feedback SQLite schemas
│   ├── Dockerfile                     # Production Python 3.11 slim backend container
│   ├── requirements.txt               # Pinned backend dependencies
│   └── verify_backend.py              # Standalone 9-endpoint integration smoke test
├── frontend/
│   ├── src/
│   │   ├── api/client.js              # Authenticated Fetch wrapper with Bearer injection
│   │   ├── components/                # LoginPage, Navbar, KnowledgeAssistant, AdminDocumentsPanel, AnalyticsAuditPanel
│   │   └── context/AuthContext.jsx    # Persistent JWT auth state provider
│   ├── Dockerfile                     # Multi-stage Node build + Nginx static server
│   ├── nginx.conf                     # SPA routing & reverse-proxy configuration
│   └── package.json
├── sample_docs/
│   ├── api_architecture_guide.md      # Sample Enterprise API Gateway & resilience SOP
│   └── incident_response_sop.md       # Sample SEV-1 incident response & rollback SOP
├── tests/
│   ├── conftest.py                    # Isolated temporary SQLite + ChromaDB test fixtures
│   ├── golden_eval_dataset.json       # Benchmark prompts, expected citations & Triad thresholds
│   ├── test_auth_and_ingestion.py     # TC-01 to TC-05: Auth, RBAC & document lifecycle tests
│   └── test_rag_evaluation.py         # TC-06 to TC-10: Golden RAG Triad, Jev gate & audit tests
├── .env.example                       # Environment variable template
├── docker-compose.yml                 # Multi-service orchestration with persistent volumes
├── LICENSE                            # MIT License
├── pyrefly.toml                       # Static type-checker workspace configuration
├── pytest.ini                         # Pytest path & cache configuration
└── README.md
```

---

## Getting Started

### Prerequisites

- **Docker Engine & Docker Compose v2+** (for containerized deployment)
- **Python 3.11+** and **Node.js 20+** (for local development and running `pytest`)
- A **Google Gemini API Key** (optional—if omitted, the agent automatically falls back to deterministic extractive synthesis for offline evaluation)

### Environment Configuration

1. Clone the repository and copy the environment template:

   ```bash
   git clone <your-repository-url>
   cd JD_Winter
   cp .env.example .env
   ```

2. Configure `.env` in the project root:

   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   JWT_SECRET_KEY=replace-with-a-cryptographically-random-secret
   DATABASE_URL=sqlite:///./enterprise_knowledge.db
   CHROMA_PERSIST_DIR=./chroma_db
   ENVIRONMENT=development
   ```

---

### Option A: Containerized Deployment (Docker Compose)

Build and start both the FastAPI backend (`:8000`) and Nginx-served React frontend (`:3000`) with named persistent volumes for SQLite and ChromaDB:

```bash
docker compose up --build -d
```

- **Web Application:** `http://localhost:3000`
- **Interactive API Docs (Swagger UI):** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/health`

To tear down the containers while preserving indexed documents and audit logs:

```bash
docker compose down
```

---

### Option B: Local Development Setup

#### 1. Start the FastAPI Backend (`http://127.0.0.1:8000`)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

#### 2. Start the React Frontend (`http://localhost:5173`)

Open a second terminal in the repository root:

```bash
cd frontend
npm install
npm run dev
```

---

## Authentication & Demo Accounts

On initial startup, the backend automatically provisions two role-scoped accounts for evaluation:

| Role | Email | Password | Authorized Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@company.com` | `admin123` | Upload/delete SOPs, query assistant, submit feedback, view org-wide audit logs |
| **Employee** | `employee@company.com` | `employee123` | Query assistant, inspect citations, submit feedback, view personal audit logs |

---

## REST API Reference

All `/api/v1/*` routes require an `Authorization: Bearer <access_token>` header obtained from `/api/v1/auth/login`.

| Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness probe returning service status and active environment |
| `POST` | `/api/v1/auth/login` | Public | Validates credentials and issues a signed JWT Bearer token |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns active user identity, email, and RBAC role |
| `POST` | `/api/v1/documents/upload` | **Admin Only** | Validates (`.pdf`/`.md`, $\le$ 10 MB), parses, chunks, and indexes SOPs |
| `GET` | `/api/v1/documents` | Authenticated | Lists all indexed documents with department, page, and chunk metadata |
| `DELETE` | `/api/v1/documents/{doc_id}` | **Admin Only** | Deletes document metadata from SQLite and purges vectors from ChromaDB |
| `POST` | `/api/v1/query/ask` | Authenticated | Executes Hybrid Search $\rightarrow$ Jev Gate $\rightarrow$ Gemini Synthesis $\rightarrow$ RAG Triad |
| `POST` | `/api/v1/feedback` | Authenticated | Records `accurate` or `needs_review` human evaluation for a `query_id` |
| `GET` | `/api/v1/analytics/history` | Authenticated | Returns aggregate RAG Triad averages and paginated query audit records |

---

## Evaluation Suite & CI/CD Pipeline

EKIA ships with an isolated **10-case `pytest` acceptance suite** (`tests/conftest.py` provisions ephemeral SQLite and ChromaDB directories per test session so local development data is never mutated).

### Run Automated Tests

```bash
pytest -v
```

| Test ID | Module | Verification Scope |
| :--- | :--- | :--- |
| **TC-01** | `test_auth_and_ingestion.py` | JWT token issuance (`200 OK`), invalid credential rejection (`401`), `/auth/me` profile |
| **TC-02** | `test_auth_and_ingestion.py` | RBAC enforcement blocking Employee document uploads and deletions (`403 Forbidden`) |
| **TC-03** | `test_auth_and_ingestion.py` | Admin contextual SOP ingestion (`201 Created`), chunk counting, and catalog listing |
| **TC-04** | `test_auth_and_ingestion.py` | Duplicate filename rejection (`409 Conflict`) and unsupported extension guard (`400 Bad Request`) |
| **TC-05** | `test_auth_and_ingestion.py` | Admin document deletion lifecycle and ChromaDB vector removal (`404` on repeat delete) |
| **TC-06** | `test_rag_evaluation.py` | Single-document SOP lookup (48-hour RCA SLA and UTC timeline policy) |
| **TC-07** | `test_rag_evaluation.py` | Multi-document synthesis across Incident SOP and API Gateway Architecture standards |
| **TC-08** | `test_rag_evaluation.py` | Technical precision extraction (`kubectl rollout undo` command verification) |
| **TC-09** | `test_rag_evaluation.py` | Out-of-scope Jev guardrail refusal (`refused: true`, `groundedness: 1.0`, zero citations) |
| **TC-10** | `test_rag_evaluation.py` | Human-in-the-loop feedback submission and Admin RAG Triad audit summary aggregation |

### Continuous Integration (`.harness/pipeline.yaml`)

Every commit triggers the **Harness CI** pipeline to:
1. Install backend dependencies and execute `pytest -v` (`TC-01` through `TC-10`) in deterministic offline-safe mode.
2. Build the React frontend production bundle (`npm ci && npm run build`) to catch UI compilation regressions.
3. Validate `docker-compose.yml` syntax and service definitions (`docker compose config -q`).

---

## Security & Resilience Architecture

- **Zero-Trust Ingestion Validation:** Enforces strict `.pdf` and `.md` extension allowlisting, 10 MB payload caps, empty-file rejection, and duplicate filename conflict checks prior to parsing.
- **Hallucination Suppression:** Combines retrieval similarity thresholds in `jev_gate.py` with strict grounding system instructions and post-generation verbatim quote verification against source chunks.
- **Graceful Degradation:** Handles upstream LLM rate limits (`429`) and capacity spikes (`503 UNAVAILABLE`) via bounded exponential backoff followed by deterministic extractive citation synthesis.
- **Secret Hygiene:** All credentials (`GEMINI_API_KEY`, `JWT_SECRET_KEY`) are injected via environment variables and excluded from version control via `.gitignore`.

---

## Contributing

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Ensure all 10 automated tests pass (`pytest -v`) and add new test cases in `tests/` for any added endpoints or retrieval logic.
3. Verify the frontend builds cleanly (`cd frontend && npm run build`).
4. Commit your changes using Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`) and open a Pull Request.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.