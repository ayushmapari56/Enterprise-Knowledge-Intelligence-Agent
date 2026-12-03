from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import require_admin
from app.database import get_db
from app.ingestion.parser import parse_document
from app.ingestion.vector_store import chunk_sections, index_document_chunks
from app.models import Document

router = APIRouter(prefix="/api/v1/documents", tags=["2. Document Ingestion"])


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    department: str = Form("General"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file must have a valid filename.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    try:
        sections = parse_document(file_bytes, file.filename)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    if not sections:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No readable text could be extracted from the document.",
        )

    page_count = max(sec["page_number"] for sec in sections)
    doc = Document(
        filename=file.filename,
        department=department.strip() or "General",
        page_count=page_count,
        chunk_count=0,
        uploaded_by=current_user.id,
    )
    db.add(doc)
    db.flush()  # Obtain doc.id before indexing chunks in ChromaDB

    chunks = chunk_sections(sections)
    chunk_count = index_document_chunks(
        doc_id=doc.id,
        department=doc.department,
        chunks=chunks,
    )

    doc.chunk_count = chunk_count
    db.commit()
    db.refresh(doc)

    return {
        "message": "Document parsed and indexed successfully.",
        "id": doc.id,
        "filename": doc.filename,
        "department": doc.department,
        "page_count": doc.page_count,
        "chunk_count": doc.chunk_count,
        "uploaded_by": current_user.email,
        "uploaded_at": doc.uploaded_at.isoformat(),
    }