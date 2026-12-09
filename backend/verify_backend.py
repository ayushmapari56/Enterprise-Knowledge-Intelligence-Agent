from fastapi.testclient import TestClient
from app.main import app


def run_full_verification():
    with TestClient(app) as client:
        # 1. System Health & Root Check
        res_root = client.get("/")
        assert res_root.status_code == 200, f"Root check failed: {res_root.text}"

        res_health = client.get("/health")
        assert res_health.status_code == 200, f"Health check failed: {res_health.text}"
        print("[PASS] 1/9 GET /health -> 200 OK")

        # 2. Auth Login (Admin & Employee) + Session Restore
        admin_login = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@company.com", "password": "admin123"},
        )
        assert admin_login.status_code == 200, f"Admin login failed: {admin_login.text}"
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        print("[PASS] 2/9 POST /api/v1/auth/login -> Admin & Employee tokens issued")

        emp_login = client.post(
            "/api/v1/auth/login",
            json={"email": "employee@company.com", "password": "employee123"},
        )
        assert emp_login.status_code == 200, f"Employee login failed: {emp_login.text}"
        emp_headers = {"Authorization": f"Bearer {emp_login.json()['access_token']}"}

        me_res = client.get("/api/v1/auth/me", headers=emp_headers)
        assert me_res.status_code == 200 and me_res.json()["role"] == "employee"
        print("[PASS] 3/9 GET /api/v1/auth/me -> Session & role verified")

        # Clean up any leftover smoke test file from prior runs
        existing_docs = client.get("/api/v1/documents", headers=admin_headers).json()["documents"]
        for d in existing_docs:
            if d["filename"] == "smoke_test_sop.md":
                client.delete(f"/api/v1/documents/{d['id']}", headers=admin_headers)

        # 3. RBAC Guard Check (Employee blocked from uploading)
        sample_sop = (
            b"# SOP-NET-099: Corporate VPN Access Policy\n\n"
            b"## 1. Session Timeout\n"
            b"All corporate VPN sessions automatically terminate after 8 hours of continuous connection "
            b"and require hardware MFA re-authentication.\n"
        )
        rbac_block = client.post(
            "/api/v1/documents/upload",
            headers=emp_headers,
            data={"department": "Security"},
            files={"file": ("smoke_test_sop.md", sample_sop, "text/markdown")},
        )
        assert rbac_block.status_code == 403, f"Expected 403 for employee upload, got {rbac_block.status_code}"

        # 4. Admin Upload + Duplicate Conflict Check
        upload_res = client.post(
            "/api/v1/documents/upload",
            headers=admin_headers,
            data={"department": "Security"},
            files={"file": ("smoke_test_sop.md", sample_sop, "text/markdown")},
        )
        assert upload_res.status_code == 201, f"Admin upload failed: {upload_res.text}"
        doc_id = upload_res.json()["id"]

        dup_res = client.post(
            "/api/v1/documents/upload",
            headers=admin_headers,
            data={"department": "Security"},
            files={"file": ("smoke_test_sop.md", sample_sop, "text/markdown")},
        )
        assert dup_res.status_code == 409, f"Expected 409 on duplicate file, got {dup_res.status_code}"
        print("[PASS] 4/9 POST /api/v1/documents/upload -> 201 Created, RBAC 403, Duplicate 409")

        # 5. Document Listing
        list_res = client.get("/api/v1/documents", headers=emp_headers)
        assert list_res.status_code == 200 and list_res.json()["total"] >= 1
        print(f"[PASS] 5/9 GET /api/v1/documents -> {list_res.json()['total']} document(s) listed")

        # 6. Grounded RAG Query + Out-of-Scope Jev Refusal
        ask_res = client.post(
            "/api/v1/query/ask",
            headers=emp_headers,
            json={"question": "After how many hours does a corporate VPN session terminate in SOP-NET-099?"},
        )
        assert ask_res.status_code == 200, f"Query ask failed: {ask_res.text}"
        ask_data = ask_res.json()
        assert ask_data["refused"] is False, f"Unexpected refusal: {ask_data}"
        assert len(ask_data["citations"]) >= 1
        query_id = ask_data["query_id"]

        refuse_res = client.post(
            "/api/v1/query/ask",
            headers=emp_headers,
            json={"question": "What is the recipe for Hyderabadi biryani?"},
        )
        assert refuse_res.status_code == 200 and refuse_res.json()["refused"] is True
        print(
            f"[PASS] 7/9 POST /api/v1/query/ask -> Grounded citation + Jev refusal verified "
            f"(RAG Triad overall={ask_data['rag_triad']['overall_rag_score']})"
        )

        # 7. Feedback Submission
        fb_res = client.post(
            "/api/v1/feedback",
            headers=emp_headers,
            json={"query_id": query_id, "rating": "accurate", "comment": "Verified 8-hour VPN rule."},
        )
        assert fb_res.status_code == 201, f"Feedback failed: {fb_res.text}"
        print("[PASS] 8/9 POST /api/v1/feedback -> 201 Created")

        # 8. Analytics History
        hist_res = client.get("/api/v1/analytics/history", headers=admin_headers)
        assert hist_res.status_code == 200 and hist_res.json()["summary"]["total_queries"] >= 1
        print("[PASS] 9/9 GET /api/v1/analytics/history -> Audit trail & RAG Triad summary verified")

        # 9. Cleanup Temporary Smoke Document
        del_res = client.delete(f"/api/v1/documents/{doc_id}", headers=admin_headers)
        assert del_res.status_code == 200, f"Delete failed: {del_res.text}"
        print("[PASS] 6/9 DELETE /api/v1/documents/{doc_id} -> Temporary test doc cleaned up")

        print("\nALL 9 BACKEND ENDPOINTS AND SECURITY GUARDS VERIFIED SUCCESSFULLY!")


if __name__ == "__main__":
    run_full_verification()
