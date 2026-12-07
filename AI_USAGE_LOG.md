# AI Usage Log — Enterprise Knowledge Intelligence Agent

| Date | Module / Feature | Prompt / Task Summary | AI Tool Used | Human Verification & Edits Made |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-01 | Project Scaffolding | Generated monorepo directory structure (5 modules), `.gitignore`, `requirements.txt`, and FastAPI `/health` check. | Gemini | Fixed nested directory layout, verified FastAPI server startup, and tested `/health` JSON response. |
| 2026-12-02 | Module 1: Auth & SQLite Models | Built SQLAlchemy schemas (`User`, `Document`, `QueryLog`, `Feedback`), bcrypt + JWT security, RBAC guards, and `POST /api/v1/auth/login`. | Gemini | Seeded default admin/employee accounts and verified JWT token generation and 401 invalid-login handling in Swagger UI. |
| 2026-12-03 | Module 2: Document Parser | Built PDF (`pypdf`) and Markdown/Text parser with whitespace normalization, heading detection, and page metadata tracking. | Gemini | Tested parser against `sample_docs/incident_response_sop.md` and verified section headings and page numbers extracted cleanly. |

| 2026-12-04 | Module 2: Contextual Retrieval & Document APIs | Added Contextual Retrieval provenance headers to ChromaDB chunks, implemented `GET /api/v1/documents` and `DELETE /api/v1/documents/{doc_id}`, and created `api_architecture_guide.md`. | Gemini | Verified upload, listing, and deletion lifecycle in Swagger UI across both sample SOP and architecture documents. |

| 2026-12-05 | Module 3: Hybrid Search & Reranking | Built calibrated BM25 + ChromaDB hybrid retrieval with stopword filtering, RRF fusion, deduplication, and Context Precision@K scoring. | Gemini | Identified stopword/min-max BM25 false positives during testing, recalibrated asymptotic scoring, and verified 0 false positives on out-of-scope queries. |


| 2026-12-07 | Module 4: Jev Gate & Grounded Synthesis | Built Jev 'System One' Choice/Noul evidence gate, strict citation-enforced Gemini prompts, verbatim snippet verification, and `POST /api/v1/query/ask`. | Gemini | Verified multi-doc synthesis across `incident_response_sop.md` and `api_architecture_guide.md` and confirmed automatic refusal on out-of-scope queries. |