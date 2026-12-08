import re
from app.retrieval.hybrid_search import tokenize_technical_text


def _split_claims(answer_text: str) -> list[str]:
    """Split an answer into individual factual sentences while ignoring inline citation brackets."""
    cleaned = re.sub(r"\[[^\]]+\]", "", answer_text)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", cleaned) if len(s.strip()) > 12]
    return sentences if sentences else ([cleaned.strip()] if cleaned.strip() else [])


def compute_rag_triad(
    question: str,
    answer: str,
    chunks: list[dict],
    avg_context_relevance: float,
    refused: bool,
) -> dict:
    """
    Compute the RAG Triad (Context Relevance, Groundedness, Answer Relevance)
    on a normalized 0.0 to 1.0 scale.
    """
    if refused or not chunks:
        return {
            "context_relevance": round(avg_context_relevance, 4),
            "groundedness": 1.0 if refused else 0.0,
            "answer_relevance": 1.0 if refused else 0.0,
            "overall_rag_score": round((avg_context_relevance + 2.0) / 3, 4) if refused else 0.0,
        }

    # 1. Context Relevance (from calibrated hybrid retrieval)
    context_rel = round(max(0.0, min(1.0, avg_context_relevance)), 4)

    # 2. Groundedness / Faithfulness (claim-by-claim verification against source chunks)
    evidence_pool_tokens: set[str] = set()
    for ch in chunks:
        evidence_pool_tokens.update(tokenize_technical_text(ch["raw_text"]))

    claims = _split_claims(answer)
    has_inline_citations = bool(re.search(r"\[[^\[\]]+,\s*Page\s*\d+\]", answer, re.IGNORECASE))

    if not claims or not evidence_pool_tokens:
        groundedness = 0.0
    else:
        claim_scores: list[float] = []
        for claim in claims:
            c_tokens = set(tokenize_technical_text(claim))
            if not c_tokens:
                continue
            overlap = len(c_tokens & evidence_pool_tokens) / len(c_tokens)
            # Boost verified claims when explicit inline citations are present
            claim_support = min(1.0, overlap * (1.25 if has_inline_citations else 1.0))
            claim_scores.append(claim_support)

        groundedness = round(sum(claim_scores) / len(claim_scores), 4) if claim_scores else 0.0

    # 3. Answer Relevance (alignment between user question intent and synthesized response)
    q_tokens = set(tokenize_technical_text(question))
    a_tokens = set(tokenize_technical_text(answer))

    if not q_tokens or not a_tokens:
        answer_rel = 0.0
    else:
        intent_coverage = len(q_tokens & a_tokens) / len(q_tokens)
        citation_bonus = 0.15 if has_inline_citations else 0.0
        answer_rel = round(min(1.0, (0.85 * intent_coverage) + citation_bonus + 0.10), 4)

    overall_score = round((context_rel + groundedness + answer_rel) / 3, 4)

    return {
        "context_relevance": context_rel,
        "groundedness": groundedness,
        "answer_relevance": answer_rel,
        "overall_rag_score": overall_score,
    }