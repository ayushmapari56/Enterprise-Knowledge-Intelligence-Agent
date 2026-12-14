import re
from rank_bm25 import BM25Okapi
from app.ingestion.vector_store import get_all_indexed_chunks, get_chroma_collection

RRF_K = 60
RELEVANCE_THRESHOLD = 0.30

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
    "for", "from", "how", "if", "in", "into", "is", "it", "its", "of", "on",
    "or", "should", "that", "the", "their", "there", "these", "this", "to",
    "was", "were", "what", "when", "where", "which", "who", "why", "will", "with",
}


def tokenize_technical_text(text: str) -> list[str]:
    """Tokenize domain terms and error codes (e.g., SEV-1, HTTP 5xx) while filtering stopwords."""
    tokens = re.findall(r"[a-z0-9][a-z0-9_-]*", text.lower())
    return [t for t in tokens if t not in STOPWORDS and len(t) > 1]


def _dense_vector_search(query: str, n_results: int) -> dict[str, dict]:
    """Run cosine similarity search against ChromaDB and return rank + similarity score per chunk."""
    collection = get_chroma_collection()
    results = collection.query(
        query_texts=[query],
        n_results=n_results,
        include=["distances"],
    )

    raw_ids = results.get("ids") or [[]]
    raw_distances = results.get("distances") or [[]]
    ids = raw_ids[0] if raw_ids else []
    distances = raw_distances[0] if raw_distances else []

    dense_hits: dict[str, dict] = {}
    for rank, (chunk_id, dist) in enumerate(zip(ids, distances), start=1):
        similarity = max(0.0, min(1.0, 1.0 - float(dist)))
        dense_hits[chunk_id] = {
            "rank": rank,
            "vector_score": similarity,
        }
    return dense_hits


def _bm25_keyword_search(query: str, chunks: list[dict]) -> dict[str, dict]:
    """Run Okapi BM25 with small-corpus exact-term coverage protection."""
    tokenized_corpus = [tokenize_technical_text(c["text"]) for c in chunks]
    query_tokens = tokenize_technical_text(query)

    if not query_tokens or not any(tokenized_corpus):
        return {}

    unique_query_tokens = set(query_tokens)
    bm25 = BM25Okapi(tokenized_corpus)
    raw_scores = bm25.get_scores(query_tokens)

    scored_items = []
    for chunk, doc_tokens, raw_score in zip(chunks, tokenized_corpus, raw_scores):
        raw_val = float(raw_score)
        calibrated_score = (raw_val / (raw_val + 2.5)) if raw_val > 0 else 0.0

        # Protect exact keyword queries (e.g., "boarding point") when a single small PDF is uploaded
        # and BM25's corpus-wide IDF collapses due to high term frequency across few chunks.
        matched = len(unique_query_tokens & set(doc_tokens))
        coverage = matched / len(unique_query_tokens)
        if coverage >= 1.0:
            calibrated_score = max(calibrated_score, 0.58)
            raw_val = max(raw_val, 3.0)
        elif coverage >= 0.5:
            calibrated_score = max(calibrated_score, 0.36 * coverage)
            raw_val = max(raw_val, 1.0)

        scored_items.append((chunk["chunk_id"], raw_val, calibrated_score))

    scored_items.sort(key=lambda item: item[2], reverse=True)

    bm25_hits: dict[str, dict] = {}
    for rank, (chunk_id, raw_val, calibrated_score) in enumerate(scored_items, start=1):
        if calibrated_score > 0.10:
            bm25_hits[chunk_id] = {
                "rank": rank,
                "bm25_raw": round(raw_val, 4),
                "bm25_score": round(calibrated_score, 4),
            }
    return bm25_hits


def compute_context_precision(ranked_candidates: list[dict], threshold: float = RELEVANCE_THRESHOLD) -> float:
    """Calculate Precision@K weighted by rank position (Comet RAG evaluation metric)."""
    if not ranked_candidates:
        return 0.0

    relevant_seen = 0
    precision_sum = 0.0
    for idx, item in enumerate(ranked_candidates, start=1):
        if item["relevance_score"] >= threshold:
            relevant_seen += 1
            precision_sum += relevant_seen / idx

    if relevant_seen == 0:
        return 0.0
    return round(precision_sum / relevant_seen, 4)


def hybrid_search(
    query: str,
    top_k: int = 4,
    min_relevance: float = RELEVANCE_THRESHOLD,
) -> dict:
    """
    Execute calibrated hybrid retrieval (Dense Vector + BM25 + RRF + Consensus Reranker)
    with deduplication and Context Precision@K scoring.
    """
    all_chunks = get_all_indexed_chunks()
    if not all_chunks or not query.strip():
        return {
            "query": query,
            "chunks": [],
            "context_precision": 0.0,
            "avg_context_relevance": 0.0,
            "total_indexed_chunks": len(all_chunks),
        }

    n_candidates = min(max(top_k * 3, 8), len(all_chunks))
    dense_hits = _dense_vector_search(query, n_results=n_candidates)
    bm25_hits = _bm25_keyword_search(query, chunks=all_chunks)

    max_possible_rrf = 2.0 / (RRF_K + 1)
    reranked_pool: list[dict] = []

    for chunk in all_chunks:
        cid = chunk["chunk_id"]
        d_info = dense_hits.get(cid)
        b_info = bm25_hits.get(cid)

        if not d_info and not b_info:
            continue

        vec_score = d_info["vector_score"] if d_info else 0.0
        bm25_score = b_info["bm25_score"] if b_info else 0.0

        rrf_raw = 0.0
        if d_info:
            rrf_raw += 1.0 / (RRF_K + d_info["rank"])
        if b_info:
            rrf_raw += 1.0 / (RRF_K + b_info["rank"])
        rrf_norm = min(1.0, rrf_raw / max_possible_rrf)

        # Consensus gate calibrated for 384-dim hashed vectors + BM25
        if vec_score < 0.14 and bm25_score < 0.30:
            relevance_score = round(max(vec_score, bm25_score) * 0.4, 4)
        else:
            blended = (0.40 * vec_score) + (0.40 * bm25_score) + (0.20 * rrf_norm)
            if vec_score >= 0.28:
                blended = max(blended, vec_score * 0.95)
            relevance_score = round(min(1.0, blended), 4)

        reranked_pool.append(
            {
                **chunk,
                "vector_score": round(vec_score, 4),
                "bm25_score": round(bm25_score, 4),
                "rrf_score": round(rrf_raw, 6),
                "relevance_score": relevance_score,
            }
        )

    reranked_pool.sort(key=lambda item: item["relevance_score"], reverse=True)

    # Deduplicate identical chunk text (prevents re-uploaded docs from crowding top_k)
    unique_candidates: list[dict] = []
    seen_texts: set[str] = set()
    for item in reranked_pool:
        normalized_body = item["raw_text"].strip()
        if normalized_body in seen_texts:
            continue
        seen_texts.add(normalized_body)
        unique_candidates.append(item)
        if len(unique_candidates) >= top_k:
            break

    context_precision = compute_context_precision(unique_candidates, threshold=min_relevance)
    filtered_chunks = [c for c in unique_candidates if c["relevance_score"] >= min_relevance]

    avg_relevance = (
        round(sum(c["relevance_score"] for c in filtered_chunks) / len(filtered_chunks), 4)
        if filtered_chunks
        else 0.0
    )

    return {
        "query": query,
        "chunks": filtered_chunks,
        "context_precision": context_precision,
        "avg_context_relevance": avg_relevance,
        "total_indexed_chunks": len(all_chunks),
    }


if __name__ == "__main__":
    test_queries = [
        "What is the rollback command when SEV-1 or HTTP 5xx errors exceed 5%?",
        "What is the recipe for Hyderabadi biryani?",
    ]
    for q in test_queries:
        print(f"\nQuery: {q}")
        res = hybrid_search(q, top_k=4)
        print(
            f"  Context Precision@4: {res['context_precision']} | "
            f"Avg Relevance: {res['avg_context_relevance']} | "
            f"Matched Chunks: {len(res['chunks'])}"
        )
        for ch in res["chunks"]:
            print(
                f"    -> [{ch['filename']} | Page {ch['page_number']}] "
                f"Score={ch['relevance_score']} (Vec={ch['vector_score']}, BM25={ch['bm25_score']})"
            )