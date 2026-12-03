# AI Usage Log — Enterprise Knowledge Intelligence Agent

| Date | Module / Feature | Prompt / Task Summary | AI Tool Used | Human Verification & Edits Made |
| :--- | :--- | :--- | :--- | :--- 

| 2026-12-01 | Project Scaffolding | Generated monorepo directory structure (5 modules), `.gitignore`, `requirements.txt`, and FastAPI `/health` check. | Gemini | Fixed nested directory layout, verified FastAPI server startup, and tested `/health` JSON response. |


| 2026-12-02 | Module 1: Auth & SQLite Models | Built SQLAlchemy schemas (`User`, `Document`, `QueryLog`, `Feedback`), bcrypt + JWT security, RBAC guards, and `POST /api/v1/auth/login`. | Gemini | Seeded default admin/employee accounts and verified JWT token generation and 401 invalid-login handling in Swagger UI. |



| 2026-12-03 | Module 2: Document Parser | Built PDF (`pypdf`) and Markdown/Text parser with whitespace normalization, heading detection, and page metadata tracking. | Gemini | Tested parser against `sample_docs/incident_response_sop.md` and verified section headings and page numbers extracted cleanly. |
