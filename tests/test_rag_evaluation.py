import json
from pathlib import Path
import pytest

DATASET_PATH = Path(__file__).resolve().parent / "golden_eval_dataset.json"

GOLDEN_INCIDENT_SOP = b"""# SOP-SRE-201: Production Incident Response & Rollback
## 1. SEV-1 Trigger & Automated Rollback
A SEV-1 incident is declared when HTTP 5xx error rates exceed 5% for 3 consecutive minutes.
The on-call SRE must immediately execute `kubectl rollout undo deployment/api-gateway -n production` to restore the last known healthy release within the 15-minute SLA.

## 2. Post-Incident RCA Policy
A formal Root Cause Analysis (RCA) must be submitted within 48 hours of incident resolution.
Every RCA report must include an exact event timeline recorded in UTC and concrete preventive action items.
"""

GOLDEN_API_ARCHITECTURE = b"""# ARCH-GW-305: Enterprise API Gateway & Resilience Standards
## 1. Circuit Breaker & Rate Limiting
The production API Gateway enforces a token-bucket rate limit of 1,200 requests per minute per tenant.
When upstream latency exceeds 2,000 ms or consecutive 5xx failures occur, the circuit breaker trips open for 30 seconds to prevent cascading failures across microservices.
"""


@pytest.fixture(scope="module", autouse=True)
def seed_golden_documents(client, admin_headers):
    """Upload golden SOPs for RAG Triad evaluation and remove them after module completion."""
    uploaded_ids = []
    docs = [
        ("golden_incident_sop.md", "Operations", GOLDEN_INCIDENT_SOP),
        ("golden_api_architecture.md", "Engineering", GOLDEN_API_ARCHITECTURE),
    ]

    for filename, dept, content in docs:
        res = client.post(
            "/api/v1/documents/upload",
            headers=admin_headers,
            data={"department": dept},
            files={"file": (filename, content, "text/markdown")},
        )
        assert res.status_code == 201, f"Failed to seed {filename}: {res.text}"
        uploaded_ids.append(res.json()["id"])

    yield

    for doc_id in uploaded_ids:
        client.delete(f"/api/v1/documents/{doc_id}", headers=admin_headers)


def _load_golden_cases():
    with open(DATASET_PATH, "r", encoding="utf-8") as f:
        return json.load(f)["cases"]


@pytest.mark.parametrize("case", _load_golden_cases(), ids=lambda c: f"{c['id']}_{c['category']}")
def test_golden_rag_triad_and_jev_guardrail(client, employee_headers, case):
    """TC-06 to TC-09: Verify Hybrid RAG retrieval, citations, RAG Triad scores, and Jev refusals."""
    res = client.post(
        "/api/v1/query/ask",
        headers=employee_headers,
        json={"question": case["question"], "top_k": 4},
    )
    assert res.status_code == 200, f"{case['id']} failed: {res.text}"
    data = res.json()

    assert data["refused"] is case["expected_refused"], (
        f"{case['id']}: Expected refused={case['expected_refused']}, got {data['refused']}"
    )

    triad = data["rag_triad"]
    assert triad["groundedness"] >= case["min_groundedness"], (
        f"{case['id']}: Groundedness {triad['groundedness']} below threshold {case['min_groundedness']}"
    )

    if case["expected_refused"]:
        assert data["citations"] == []
        assert "insufficient evidence" in data["answer"].lower()
    else:
        assert len(data["citations"]) >= 1
        cited_files = {c["filename"] for c in data["citations"]}
        assert any(src in cited_files for src in case["expected_sources"]), (
            f"{case['id']}: Expected one of {case['expected_sources']}, got {cited_files}"
        )
        combined_text = (
            data["answer"] + " " + " ".join(c["verbatim_snippet"] for c in data["citations"])
        ).lower()
        for kw in case["expected_keywords"]:
            assert kw.lower() in combined_text, (
                f"{case['id']}: Missing expected keyword '{kw}' in answer/citations"
            )


def test_tc10_human_feedback_and_audit_analytics_persistence(client, employee_headers, admin_headers):
    """TC-10: Verify feedback submission persists and updates Admin RAG Triad audit summary."""
    ask_res = client.post(
        "/api/v1/query/ask",
        headers=employee_headers,
        json={"question": "What is the tenant rate limit on the production API Gateway?"},
    )
    assert ask_res.status_code == 200
    query_id = ask_res.json()["query_id"]

    fb_res = client.post(
        "/api/v1/feedback",
        headers=employee_headers,
        json={
            "query_id": query_id,
            "rating": "accurate",
            "comment": "Verified 1,200 req/min rate limit from ARCH-GW-305.",
        },
    )
    assert fb_res.status_code == 201
    assert fb_res.json()["rating"] == "accurate"

    audit_res = client.get("/api/v1/analytics/history?limit=20", headers=admin_headers)
    assert audit_res.status_code == 200
    audit_data = audit_res.json()

    assert audit_data["summary"]["total_queries"] >= 1
    assert audit_data["summary"]["accurate_ratings"] >= 1
    assert audit_data["summary"]["avg_groundedness"] > 0.0