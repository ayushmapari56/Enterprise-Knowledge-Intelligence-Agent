# AI Usage Log — Enterprise Knowledge Intelligence Agent

| Date | Module / Feature | Prompt / Task Summary | AI Tool Used | Human Verification & Edits Made |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-01 | Project Scaffolding | Generated monorepo directory structure (5 modules), `.gitignore`, `requirements.txt`, and FastAPI `/health` check. | Gemini | Fixed nested directory layout, verified FastAPI server startup, and tested `/health` JSON response. |
| 2026-12-02 | Module 1: Auth & SQLite Models | Built SQLAlchemy schemas (`User`, `Document`, `QueryLog`, `Feedback`), bcrypt + JWT security, RBAC guards, and `POST /api/v1/auth/login`. | Gemini | Seeded default admin/employee accounts and verified JWT token generation and 401 invalid-login handling in Swagger UI. |
| 2026-12-03 | Module 2: Document Parser | Built PDF (`pypdf`) and Markdown/Text parser with whitespace normalization, heading detection, and page metadata tracking. | Gemini | Tested parser against `sample_docs/incident_response_sop.md` and verified section headings and page numbers extracted cleanly. |

| 2026-12-04 | Module 2: Contextual Retrieval & Document APIs | Added Contextual Retrieval provenance headers to ChromaDB chunks, implemented `GET /api/v1/documents` and `DELETE /api/v1/documents/{doc_id}`, and created `api_architecture_guide.md`. | Gemini | Verified upload, listing, and deletion lifecycle in Swagger UI across both sample SOP and architecture documents. |

| 2026-12-05 | Module 3: Hybrid Search & Reranking | Built calibrated BM25 + ChromaDB hybrid retrieval with stopword filtering, RRF fusion, deduplication, and Context Precision@K scoring. | Gemini | Identified stopword/min-max BM25 false positives during testing, recalibrated asymptotic scoring, and verified 0 false positives on out-of-scope queries. |


| 2026-12-07 | Module 4: Jev Gate & Grounded Synthesis | Built Jev 'System One' Choice/Noul evidence gate, strict citation-enforced Gemini prompts, verbatim snippet verification, and `POST /api/v1/query/ask`. | Gemini | Verified multi-doc synthesis across `incident_response_sop.md` and `api_architecture_guide.md` and confirmed automatic refusal on out-of-scope queries. |

| 2026-12-09 | Backend Hardening & 9-Endpoint Verification | Added duplicate document conflict guard (`409`), 10 MB upload size limit, root discovery endpoint, global JSON exception handler, and automated 9-endpoint smoke test script (`verify_backend.py`). | Gemini | Executed `verify_backend.py` and verified all 9 REST APIs, RBAC `403` guards, Jev refusal calibration, and RAG Triad audit metrics. |

| 2026-12-09 | Frontend Shell & JWT Authentication UI | Scaffolded React + Vite + Tailwind CSS frontend, built centralized Bearer API client, `AuthContext` session persistence, role-aware `Navbar`, and enterprise `LoginPage`. | Gemini | Verified Employee vs. Admin RBAC tab visibility and browser refresh session restoration against FastAPI `/auth/login` and `/auth/me`. |


| 2026-12-10 | Knowledge Base Admin Panel UI | Built `AdminDocumentsPanel.jsx` with KPI summary cards, `.pdf`/`.md` SOP upload form, department tagging, duplicate `409` error banners, searchable inventory table, and ChromaDB deletion controls. | Gemini | Tested Admin document upload, duplicate conflict alert, live chunk counter updates, and document deletion on `http://localhost:5173`. |



| 2026-12-10 | Split-Screen Evidence Viewer & RAG Triad UI | Built `KnowledgeAssistant.jsx` (split-screen Q&A, inline citation badges, verbatim quote cards, Jev telemetry, live RAG Triad meters, and feedback buttons) and `AnalyticsAuditPanel.jsx`. | Gemini | Verified end-to-end grounded Q&A, Jev refusal display, feedback logging, and RAG Triad audit table on `http://localhost:5173`. |

| 2026-12-11 | Golden RAG Evaluation Suite (TC-06 to TC-10) & Harness CI | Created `tests/golden_eval_dataset.json`, parameterized RAG Triad & Jev guardrail evaluation tests (`TC-06` to `TC-10`) in `tests/test_rag_evaluation.py`, and `.harness/pipeline.yaml` for automated CI verification. | Gemini | Executed full 10-case `pytest -v` suite (`10 passed`) covering RBAC, Hybrid RAG, Jev refusals, RAG Triad thresholds, and audit persistence. |