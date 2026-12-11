import json
import time
from fastapi import APIRouter, Depends, HTTPException, status
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agent.jev_gate import evaluate_evidence_gate
from app.agent.prompts import (
    AgentSynthesisOutput,
    CitationSelection,
    SYSTEM_GROUNDING_PROMPT,
    build_rag_user_prompt,
)
from app.analytics.evaluator import compute_rag_triad
from app.auth.models import User
from app.auth.security import get_current_user
from app.config import settings
from app.database import get_db
from app.models import QueryLog
from app.retrieval.hybrid_search import hybrid_search

router = APIRouter(prefix="/api/v1/query", tags=["4. Knowledge Agent"])

REFUSAL_MESSAGE = "Insufficient evidence in company documents to answer this question."


class AskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000)
    top_k: int = Field(default=4, ge=1, le=8)


class EvidenceCitation(BaseModel):
    filename: str
    department: str
    page_number: int
    section_heading: str
    verbatim_snippet: str
    relevance_score: float


class RagTriadMetrics(BaseModel):
    context_relevance: float
    groundedness: float
    answer_relevance: float
    overall_rag_score: float


class AskResponse(BaseModel):
    query_id: int
    question: str
    answer: str
    refused: bool
    query_complexity: str
    jev_noul_confidence: float
    context_precision: float
    rag_triad: RagTriadMetrics
    latency_ms: float
    citations: list[EvidenceCitation]


def _build_extractive_synthesis(chunks: list[dict]) -> AgentSynthesisOutput:
    """Deterministic cited synthesis used in offline CI or when Gemini returns 503/429."""
    lines = []
    fallback_citations = []
    for idx, ch in enumerate(chunks[:2], start=1):
        clean_lines = [ln.strip() for ln in ch["raw_text"].splitlines() if ln.strip()]
        snippet = " ".join(clean_lines)[:320]
        lines.append(f"{snippet} [{ch['filename']}, Page {ch['page_number']}]")
        fallback_citations.append(
            CitationSelection(chunk_index=idx, verbatim_quote=snippet)
        )
    return AgentSynthesisOutput(
        insufficient_evidence=False,
        answer=" ".join(lines),
        citations=fallback_citations,
    )


def _synthesize_with_gemini(question: str, chunks: list[dict]) -> AgentSynthesisOutput:
    """Call Gemini with structured JSON schema enforcement and resilient 503 retry/fallback."""
    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key or api_key == "your-gemini-api-key-here":
        return _build_extractive_synthesis(chunks)

    client = genai.Client(api_key=api_key)
    user_prompt = build_rag_user_prompt(question, chunks)

    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_GROUNDING_PROMPT,
                    response_mime_type="application/json",
                    response_schema=AgentSynthesisOutput,
                    temperature=0.1,
                ),
            )
            if isinstance(response.parsed, AgentSynthesisOutput):
                return response.parsed
            if response.text:
                return AgentSynthesisOutput.model_validate_json(response.text)
            return _build_extractive_synthesis(chunks)
        except Exception as exc:
            err_upper = str(exc).upper()
            is_transient = any(
                code in err_upper for code in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED")
            )
            if is_transient and attempt < 2:
                time.sleep(1.5 * (attempt + 1))
                continue
            if is_transient:
                return _build_extractive_synthesis(chunks)
            raise

    return _build_extractive_synthesis(chunks)


def _log_and_return_refusal(
    db: Session,
    user_id: int,
    question: str,
    complexity: str,
    noul_prob: float,
    retrieval_result: dict,
    start_time: float,
) -> AskResponse:
    triad = compute_rag_triad(
        question=question,
        answer=REFUSAL_MESSAGE,
        chunks=[],
        avg_context_relevance=retrieval_result["avg_context_relevance"],
        refused=True,
    )
    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

    log_entry = QueryLog(
        user_id=user_id,
        question=question,
        answer=REFUSAL_MESSAGE,
        citations_json="[]",
        refused=True,
        context_relevance=triad["context_relevance"],
        groundedness=triad["groundedness"],
        answer_relevance=triad["answer_relevance"],
        latency_ms=latency_ms,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)

    return AskResponse(
        query_id=log_entry.id,
        question=question,
        answer=REFUSAL_MESSAGE,
        refused=True,
        query_complexity=complexity,
        jev_noul_confidence=noul_prob,
        context_precision=retrieval_result["context_precision"],
        rag_triad=RagTriadMetrics(**triad),
        latency_ms=latency_ms,
        citations=[],
    )


@router.post("/ask", response_model=AskResponse)
def ask_knowledge_agent(
    payload: AskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    start_time = time.perf_counter()
    question = payload.question.strip()

    # 1. Hybrid Retrieval (Dense Vector + BM25 + RRF)
    retrieval_result = hybrid_search(query=question, top_k=payload.top_k)
    chunks = retrieval_result["chunks"]

    # 2. Jev 'System One' Decision Gate (Choice + Noul Refusal Calibration)
    gate = evaluate_evidence_gate(question=question, retrieved_chunks=chunks)

    if gate["should_refuse"]:
        return _log_and_return_refusal(
            db=db,
            user_id=current_user.id,
            question=question,
            complexity=gate["query_complexity"],
            noul_prob=gate["noul_evidence_prob"],
            retrieval_result=retrieval_result,
            start_time=start_time,
        )

    # 3. Grounded Synthesis via Gemini (with 503 retry & extractive fallback)
    try:
        synthesis = _synthesize_with_gemini(question=question, chunks=chunks)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI synthesis provider error: {str(exc)}",
        )

    if synthesis.insufficient_evidence:
        return _log_and_return_refusal(
            db=db,
            user_id=current_user.id,
            question=question,
            complexity="out_of_scope",
            noul_prob=gate["noul_evidence_prob"],
            retrieval_result=retrieval_result,
            start_time=start_time,
        )

    # 4. Verify & Map Verbatim Citations Against Indexed Chunks
    verified_citations: list[EvidenceCitation] = []
    seen_chunk_indices: set[int] = set()

    for item in synthesis.citations:
        idx = item.chunk_index - 1
        if idx < 0 or idx >= len(chunks) or idx in seen_chunk_indices:
            continue
        seen_chunk_indices.add(idx)
        src = chunks[idx]

        quote = item.verbatim_quote.strip()
        if not quote or quote.lower() not in src["raw_text"].lower():
            quote = src["raw_text"].strip()[:240]

        verified_citations.append(
            EvidenceCitation(
                filename=src["filename"],
                department=src["department"],
                page_number=src["page_number"],
                section_heading=src["section_heading"],
                verbatim_snippet=quote,
                relevance_score=src["relevance_score"],
            )
        )

    if not verified_citations and chunks:
        top_src = chunks[0]
        verified_citations.append(
            EvidenceCitation(
                filename=top_src["filename"],
                department=top_src["department"],
                page_number=top_src["page_number"],
                section_heading=top_src["section_heading"],
                verbatim_snippet=top_src["raw_text"].strip()[:240],
                relevance_score=top_src["relevance_score"],
            )
        )

    # 5. Compute Live RAG Triad Scores & Persist Audit Record
    triad = compute_rag_triad(
        question=question,
        answer=synthesis.answer,
        chunks=chunks,
        avg_context_relevance=retrieval_result["avg_context_relevance"],
        refused=False,
    )
    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

    log_entry = QueryLog(
        user_id=current_user.id,
        question=question,
        answer=synthesis.answer,
        citations_json=json.dumps([c.model_dump() for c in verified_citations]),
        refused=False,
        context_relevance=triad["context_relevance"],
        groundedness=triad["groundedness"],
        answer_relevance=triad["answer_relevance"],
        latency_ms=latency_ms,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)

    return AskResponse(
        query_id=log_entry.id,
        question=question,
        answer=synthesis.answer,
        refused=False,
        query_complexity=gate["query_complexity"],
        jev_noul_confidence=gate["noul_evidence_prob"],
        context_precision=retrieval_result["context_precision"],
        rag_triad=RagTriadMetrics(**triad),
        latency_ms=latency_ms,
        citations=verified_citations,
    )