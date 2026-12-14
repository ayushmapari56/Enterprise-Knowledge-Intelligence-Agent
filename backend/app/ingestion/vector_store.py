import gc
import hashlib
import math
import re
from typing import Any
import chromadb
import numpy as np
from chromadb.api.types import Embeddable, EmbeddingFunction, Embeddings, Metadata
from app.config import settings

COLLECTION_NAME = "enterprise_sops"


class LightweightEmbeddingFunction(EmbeddingFunction):
    """Zero-dependency 384-dim feature-hashing embedder for 512MB cloud containers."""

    def __init__(self, dim: int = 384):
        self.dim = dim

    @staticmethod
    def name() -> str:
        return "lightweight_hash_384"

    def get_config(self) -> dict[str, Any]:
        return {"dim": self.dim}

    @staticmethod
    def build_from_config(config: dict[str, Any]) -> "LightweightEmbeddingFunction":
        return LightweightEmbeddingFunction(dim=int(config.get("dim", 384)))

    def __call__(self, input: Embeddable) -> Embeddings:
        embeddings: Embeddings = []
        for item in input:
            text = item if isinstance(item, str) else str(item)
            vec = np.zeros(self.dim, dtype=np.float32)
            tokens = re.findall(r"[a-z0-9_./:-]+", text.lower())
            for tok in tokens:
                digest = hashlib.blake2b(tok.encode("utf-8"), digest_size=8).digest()
                idx = int.from_bytes(digest[:4], "little") % self.dim
                sign = 1.0 if (digest[4] & 1) == 0 else -1.0
                vec[idx] += sign
            norm = float(np.linalg.norm(vec)) or 1.0
            normalized: np.ndarray = (vec / norm).astype(np.float32)
            embeddings.append(normalized)
        return embeddings


def get_chroma_collection():
    """Return or create the persistent ChromaDB collection with lightweight embeddings."""
    client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
        embedding_function=LightweightEmbeddingFunction(),
    )


def split_text_with_overlap(text: str, chunk_size: int = 750, chunk_overlap: int = 150) -> list[str]:
    """Split text into focused overlapping chunks while respecting newline and word boundaries."""
    chunks: list[str] = []
    text_len = len(text)
    start = 0

    while start < text_len:
        end = min(start + chunk_size, text_len)
        if end < text_len:
            split_pos = max(text.rfind("\n", start, end), text.rfind(" ", start, end))
            if split_pos > start + (chunk_size // 2):
                end = split_pos

        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= text_len:
            break
        start = max(end - chunk_overlap, start + 1)

    return chunks


def format_contextual_chunk(filename: str, department: str, section_heading: str, raw_text: str) -> str:
    """Prepend document and section context so isolated chunks never lose entity provenance."""
    return (
        f"[Document: {filename} | Department: {department} | Section: {section_heading}]\n"
        f"{raw_text}"
    )


def chunk_sections(
    sections: list[dict], chunk_size: int = 750, chunk_overlap: int = 150
) -> list[dict]:
    """Convert parsed page/section blocks into metadata-enriched chunks."""
    enriched_chunks: list[dict] = []

    for section in sections:
        text_pieces = split_text_with_overlap(
            section["text"], chunk_size=chunk_size, chunk_overlap=chunk_overlap
        )
        for piece in text_pieces:
            enriched_chunks.append(
                {
                    "filename": section["filename"],
                    "page_number": section["page_number"],
                    "section_heading": section["section_heading"],
                    "text": piece,
                }
            )

    return enriched_chunks


def index_document_chunks(doc_id: int, department: str, chunks: list[dict]) -> int:
    """Store contextualized chunks in ChromaDB in low-memory batches."""
    if not chunks:
        return 0

    collection = get_chroma_collection()
    batch_size = 25

    for batch_start in range(0, len(chunks), batch_size):
        batch = chunks[batch_start : batch_start + batch_size]
        ids = [f"doc_{doc_id}_chunk_{batch_start + i}" for i in range(len(batch))]
        contextual_documents = [
            format_contextual_chunk(
                filename=str(chunk["filename"]),
                department=str(department),
                section_heading=str(chunk["section_heading"]),
                raw_text=str(chunk["text"]),
            )
            for chunk in batch
        ]
        metadatas: list[Metadata] = [
            {
                "doc_id": int(doc_id),
                "filename": str(chunk["filename"]),
                "department": str(department),
                "page_number": int(chunk["page_number"]),
                "section_heading": str(chunk["section_heading"]),
                "chunk_index": int(batch_start + i),
                "raw_text": str(chunk["text"]),
            }
            for i, chunk in enumerate(batch)
        ]
        collection.upsert(ids=ids, documents=contextual_documents, metadatas=metadatas)
        gc.collect()

    return len(chunks)


def delete_document_chunks(doc_id: int) -> None:
    """Remove all vector chunks belonging to a specific document ID."""
    collection = get_chroma_collection()
    collection.delete(where={"doc_id": doc_id})


def get_all_indexed_chunks() -> list[dict]:
    """Fetch all stored chunks and metadata from ChromaDB for hybrid retrieval."""
    collection = get_chroma_collection()
    records = collection.get(include=["documents", "metadatas"])
    items: list[dict] = []

    ids = records.get("ids") or []
    documents = records.get("documents") or []
    metadatas = records.get("metadatas") or []

    for chunk_id, contextual_text, meta in zip(ids, documents, metadatas):
        safe_meta = meta or {}
        items.append(
            {
                "chunk_id": chunk_id,
                "text": contextual_text,
                "raw_text": safe_meta.get("raw_text") or contextual_text,
                "doc_id": safe_meta.get("doc_id"),
                "filename": safe_meta.get("filename"),
                "department": safe_meta.get("department", "General"),
                "page_number": safe_meta.get("page_number", 1),
                "section_heading": safe_meta.get("section_heading", ""),
            }
        )

    return items