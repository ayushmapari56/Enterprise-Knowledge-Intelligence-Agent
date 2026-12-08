import json
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import get_current_user
from app.database import get_db
from app.models import Feedback, QueryLog

router = APIRouter(prefix="/api/v1", tags=["5. Analytics & Feedback"])


class FeedbackRequest(BaseModel):
    query_id: int = Field(..., ge=1)
    rating: Literal["accurate", "needs_review"]
    comment: str = Field(default="", max_length=500)


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query_record = db.query(QueryLog).filter(QueryLog.id == payload.query_id).first()
    if not query_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Query log with ID {payload.query_id} not found.",
        )

    existing = (
        db.query(Feedback)
        .filter(Feedback.query_id == payload.query_id, Feedback.user_id == current_user.id)
        .first()
    )

    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment.strip()
        db.commit()
        db.refresh(existing)
        return {
            "message": "Feedback updated successfully.",
            "feedback_id": existing.id,
            "query_id": existing.query_id,
            "rating": existing.rating,
            "comment": existing.comment,
        }

    fb = Feedback(
        query_id=payload.query_id,
        user_id=current_user.id,
        rating=payload.rating,
        comment=payload.comment.strip(),
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)

    return {
        "message": "Feedback recorded successfully.",
        "feedback_id": fb.id,
        "query_id": fb.query_id,
        "rating": fb.rating,
        "comment": fb.comment,
    }


@router.get("/analytics/history")
def get_analytics_history(
    limit: int = 25,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(QueryLog)
    # Admins inspect organization-wide audit logs; Employees inspect their own queries
    if current_user.role != "admin":
        query = query.filter(QueryLog.user_id == current_user.id)

    logs = query.order_by(QueryLog.created_at.desc()).limit(min(limit, 100)).all()
    log_ids = [item.id for item in logs]

    feedback_map: dict[int, Feedback] = {}
    if log_ids:
        feedback_rows = db.query(Feedback).filter(Feedback.query_id.in_(log_ids)).all()
        for row in feedback_rows:
            feedback_map[row.query_id] = row

    user_emails = {u.id: u.email for u in db.query(User).all()}

    total = len(logs)
    avg_latency = round(sum(l.latency_ms for l in logs) / total, 2) if total else 0.0
    avg_context_rel = round(sum(l.context_relevance for l in logs) / total, 4) if total else 0.0
    avg_groundedness = round(sum(l.groundedness for l in logs) / total, 4) if total else 0.0
    avg_answer_rel = round(sum(l.answer_relevance for l in logs) / total, 4) if total else 0.0

    accurate_count = sum(1 for fb in feedback_map.values() if fb.rating == "accurate")
    needs_review_count = sum(1 for fb in feedback_map.values() if fb.rating == "needs_review")

    history_items = []
    for item in logs:
        fb = feedback_map.get(item.id)
        try:
            citations = json.loads(item.citations_json)
        except Exception:
            citations = []

        history_items.append(
            {
                "query_id": item.id,
                "user_email": user_emails.get(item.user_id, "unknown"),
                "question": item.question,
                "answer": item.answer,
                "refused": item.refused,
                "citation_count": len(citations),
                "rag_triad": {
                    "context_relevance": item.context_relevance,
                    "groundedness": item.groundedness,
                    "answer_relevance": item.answer_relevance,
                },
                "latency_ms": item.latency_ms,
                "feedback": {
                    "rating": fb.rating,
                    "comment": fb.comment,
                }
                if fb
                else None,
                "created_at": item.created_at.isoformat(),
            }
        )

    return {
        "summary": {
            "total_queries": total,
            "avg_latency_ms": avg_latency,
            "avg_context_relevance": avg_context_rel,
            "avg_groundedness": avg_groundedness,
            "avg_answer_relevance": avg_answer_rel,
            "accurate_ratings": accurate_count,
            "needs_review_ratings": needs_review_count,
        },
        "history": history_items,
    }