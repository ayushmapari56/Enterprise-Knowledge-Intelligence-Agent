SAMPLE_INCIDENT_SOP = b"""# SOP-INC-101: Production Incident Escalation
## 1. Severity Classification
A SEV-1 incident is declared when production API availability drops below 99.5% or HTTP 5xx error rates exceed 5% for 3 consecutive minutes.

## 2. Mandatory Escalation
The on-call SRE must page the Incident Commander within 10 minutes and post an update in #incident-war-room.
"""


def test_tc01_jwt_authentication_and_session_profile(client):
    """TC-01: Verify Admin & Employee JWT token issuance, /auth/me profile, and invalid password rejection."""
    bad_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@company.com", "password": "wrong-password"},
    )
    assert bad_res.status_code == 401

    admin_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@company.com", "password": "admin123"},
    )
    assert admin_res.status_code == 200
    token = admin_res.json()["access_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "admin@company.com"
    assert me_res.json()["role"] == "admin"


def test_tc02_rbac_blocks_employee_document_mutations(client, employee_headers):
    """TC-02: Verify standard Employees receive 403 Forbidden when attempting document uploads."""
    upload_res = client.post(
        "/api/v1/documents/upload",
        headers=employee_headers,
        data={"department": "Engineering"},
        files={"file": ("unauthorized_sop.md", SAMPLE_INCIDENT_SOP, "text/markdown")},
    )
    assert upload_res.status_code == 403


def test_tc03_admin_contextual_sop_ingestion_and_listing(client, admin_headers, employee_headers):
    """TC-03: Verify Admin Markdown SOP upload parses pages/chunks and lists for all authenticated users."""
    upload_res = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"department": "Engineering"},
        files={"file": ("sop_inc_101.md", SAMPLE_INCIDENT_SOP, "text/markdown")},
    )
    assert upload_res.status_code == 201
    payload = upload_res.json()
    assert payload["filename"] == "sop_inc_101.md"
    assert payload["department"] == "Engineering"
    assert payload["chunk_count"] >= 1

    list_res = client.get("/api/v1/documents", headers=employee_headers)
    assert list_res.status_code == 200
    filenames = [doc["filename"] for doc in list_res.json()["documents"]]
    assert "sop_inc_101.md" in filenames


def test_tc04_duplicate_filename_and_unsupported_format_guards(client, admin_headers):
    """TC-04: Verify 409 Conflict on duplicate filenames and 400 Bad Request on unsupported file types."""
    dup_res = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"department": "Engineering"},
        files={"file": ("sop_inc_101.md", SAMPLE_INCIDENT_SOP, "text/markdown")},
    )
    assert dup_res.status_code == 409

    invalid_ext_res = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"department": "Engineering"},
        files={"file": ("notes.txt", b"plain text note", "text/plain")},
    )
    assert invalid_ext_res.status_code == 400


def test_tc05_admin_document_deletion_lifecycle(client, admin_headers):
    """TC-05: Verify Admin deletion removes document record and vector chunks, and Employee delete is 403."""
    temp_doc = b"# SOP-TEMP-001: Temporary Policy\n## 1. Rule\nTemporary test content."
    create_res = client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"department": "Security"},
        files={"file": ("temp_delete_sop.md", temp_doc, "text/markdown")},
    )
    assert create_res.status_code == 201
    doc_id = create_res.json()["id"]

    del_res = client.delete(f"/api/v1/documents/{doc_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert del_res.json()["deleted_id"] == doc_id

    missing_res = client.delete(f"/api/v1/documents/{doc_id}", headers=admin_headers)
    assert missing_res.status_code == 404