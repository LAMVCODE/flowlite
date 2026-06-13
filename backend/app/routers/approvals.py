from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.request import ApprovalStep, Request
from app.models.user import User
from app.schemas.request import RequestList
from app.routers.requests import _LIST_OPTS, _build_response

router = APIRouter(prefix="/approvals", tags=["approvals"])


@router.get("", response_model=RequestList)
def list_approvals(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("approver", "admin"):
        raise HTTPException(status_code=403, detail="Se requiere rol aprobador o administrador")

    pending_ids = db.execute(
        select(ApprovalStep.request_id).where(
            ApprovalStep.approver_id == current_user.id,
            ApprovalStep.status == "pending",
        )
    ).scalars().all()

    if not pending_ids:
        return RequestList(items=[], total=0, page=page, per_page=per_page)

    conds = [Request.id.in_(pending_ids)]
    if search:
        conds.append(Request.title.ilike(f"%{search}%"))

    total = db.execute(select(func.count()).select_from(Request).where(*conds)).scalar()
    reqs = db.execute(
        select(Request).options(*_LIST_OPTS).where(*conds)
        .order_by(Request.created_at.asc())
        .offset((page - 1) * per_page).limit(per_page)
    ).scalars().all()

    return RequestList(items=[_build_response(r) for r in reqs], total=total, page=page, per_page=per_page)
