from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import get_current_user, require_admin
from app.database import get_db
from app.ingestion.parser import parse_document
from app.ingestion.vector_store import (
    chunk_sections,
    delete_document_chunks,
    index_document_chunks,
)
from app.models import Document

router = APIRouter(prefix="/api/v1/documents", tags=["2. Document Ingestion"])

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".md"}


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

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Only .pdf and .md SOP files are accepted.",
        )

    existing_doc = db.query(Document).filter(Document.filename == file.filename).first()
    if existing_doc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Document '{file.filename}' already exists (ID {existing_doc.id}). Delete the existing version before re-uploading.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the maximum allowed size of 10 MB.",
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
    db.flush()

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
        "message": "Document parsed and indexed with contextual headers.",
        "id": doc.id,
        "filename": doc.filename,
        "department": doc.department,
        "page_count": doc.page_count,
        "chunk_count": doc.chunk_count,
        "uploaded_by": current_user.email,
        "uploaded_at": doc.uploaded_at.isoformat(),
    }


@router.get("")
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).order_by(Document.uploaded_at.desc()).all()
    return {
        "total": len(docs),
        "documents": [
            {
                "id": d.id,
                "filename": d.filename,
                "department": d.department,
                "page_count": d.page_count,
                "chunk_count": d.chunk_count,
                "uploaded_at": d.uploaded_at.isoformat(),
            }
            for d in docs
        ],
    }


@router.delete("/{doc_id}")
def delete_document(
    doc_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {doc_id} not found.",
        )

    delete_document_chunks(doc_id)
    filename = doc.filename
    db.delete(doc)
    db.commit()

    return {
        "message": f"Document '{filename}' and its vector chunks have been removed.",
        "deleted_id": doc_id,
    }