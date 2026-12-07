import httpx
from app.config import settings
from app.retrieval.hybrid_search import tokenize_technical_text


def evaluate_evidence_gate(question: str, retrieved_chunks: list[dict]) -> dict:
    """
    Fast 'System One' judgment gate (Jev-compatible Choice + Noul evaluator).
    Classifies query routing and blocks generation when retrieved chunks lack evidence.
    """
    if not retrieved_chunks:
        return {
            "query_complexity": "out_of_scope",
            "noul_evidence_prob": 0.0,
            "should_refuse": True,
            "gate_reason": "No indexed SOP chunks passed the hybrid relevance threshold.",
        }

    # Check lexical + semantic alignment between question terms and retrieved evidence
    q_tokens = set(tokenize_technical_text(question))
    chunk_tokens: set[str] = set()
    unique_docs: set[str] = set()

    for chunk in retrieved_chunks:
        chunk_tokens.update(tokenize_technical_text(chunk["raw_text"]))
        unique_docs.add(chunk["filename"])

    overlap_ratio = (len(q_tokens & chunk_tokens) / len(q_tokens)) if q_tokens else 0.0
    top_relevance = max(c["relevance_score"] for c in retrieved_chunks)

    # Calibrated Noul probability combining top retrieval score and question-term coverage
    noul_prob = round(min(1.0, (0.65 * top_relevance) + (0.35 * overlap_ratio)), 4)

    # Optional remote Jev endpoint check when JEV_API_KEY is configured
    if settings.JEV_API_KEY and settings.JEV_API_KEY.strip():
        try:
            with httpx.Client(timeout=1.5) as client:
                resp = client.post(
                    "https://api.typesafe.ai/v1/judge",
                    headers={"Authorization": f"Bearer {settings.JEV_API_KEY}"},
                    json={
                        "question": question,
                        "evidence": [c["raw_text"] for c in retrieved_chunks[:3]],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    noul_prob = float(data.get("noul_prob", noul_prob))
        except Exception:
            pass  # Fall back cleanly to local calibrated Noul score

    if noul_prob < 0.35:
        return {
            "query_complexity": "out_of_scope",
            "noul_evidence_prob": noul_prob,
            "should_refuse": True,
            "gate_reason": f"Insufficient evidence confidence (Noul={noul_prob:.2f} < 0.35).",
        }

    complexity = "multi_doc_synthesis" if len(unique_docs) > 1 else "single_doc_lookup"
    return {
        "query_complexity": complexity,
        "noul_evidence_prob": noul_prob,
        "should_refuse": False,
        "gate_reason": f"Evidence verified across {len(unique_docs)} document(s) (Noul={noul_prob:.2f}).",
    }