import chromadb
from app.config import settings

COLLECTION_NAME = "enterprise_sops"


def get_chroma_collection():
    """Return or create the persistent ChromaDB collection for company documents."""
    client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def split_text_with_overlap(text: str, chunk_size: int = 750, chunk_overlap: int = 150) -> list[str]:
    """Split text into overlapping chunks while respecting newline and word boundaries."""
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
    """Store contextualized chunks in ChromaDB while preserving raw text for verbatim citations."""
    if not chunks:
        return 0

    collection = get_chroma_collection()
    ids = [f"doc_{doc_id}_chunk_{idx}" for idx in range(len(chunks))]
    contextual_documents = [
        format_contextual_chunk(
            filename=chunk["filename"],
            department=department,
            section_heading=chunk["section_heading"],
            raw_text=chunk["text"],
        )
        for chunk in chunks
    ]
    metadatas = [
        {
            "doc_id": doc_id,
            "filename": chunk["filename"],
            "department": department,
            "page_number": chunk["page_number"],
            "section_heading": chunk["section_heading"],
            "chunk_index": idx,
            "raw_text": chunk["text"],
        }
        for idx, chunk in enumerate(chunks)
    ]

    collection.upsert(ids=ids, documents=contextual_documents, metadatas=metadatas)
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

    for chunk_id, contextual_text, meta in zip(
        records.get("ids", []),
        records.get("documents", []),
        records.get("metadatas", []),
    ):
        items.append(
            {
                "chunk_id": chunk_id,
                "text": contextual_text,
                "raw_text": meta.get("raw_text") or contextual_text,
                "doc_id": meta.get("doc_id"),
                "filename": meta.get("filename"),
                "department": meta.get("department", "General"),
                "page_number": meta.get("page_number", 1),
                "section_heading": meta.get("section_heading", ""),
            }
        )

    return items