from datetime import datetime, timedelta, timezone
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.request import ApprovalStep, Request
from app.models.request_type import RequestType
from app.models.user import User

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


class RecentRequest(BaseModel):
    id: UUID
    title: str
    status: str
    priority: str
    request_type_name: str
    created_at: datetime


class StatusCount(BaseModel):
    status: str
    count: int


class TypeCount(BaseModel):
    name: str
    count: int


class AreaCount(BaseModel):
    area: str
    count: int


class DashboardStats(BaseModel):
    pending_count: int
    approved_this_month: int
    rejected_count: int
    avg_approval_days: Optional[float]
    recent_requests: List[RecentRequest]
    by_status: List[StatusCount]
    by_type: List[TypeCount]
    overdue_count: int
    by_area: List[AreaCount]


def _base_condition(current_user: User):
    company_filter = Request.company_id == current_user.company_id
    if current_user.role in ("admin", "auditor"):
        return company_filter
    if current_user.role == "requester":
        return company_filter & (Request.requester_id == current_user.id)
    # approver: requests where this user has an approval step
    step_subq = (
        select(ApprovalStep.request_id)
        .where(ApprovalStep.approver_id == current_user.id)
        .scalar_subquery()
    )
    return company_filter & Request.id.in_(step_subq)


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cond = _base_condition(current_user)
    now = datetime.now(timezone.utc)

    pending_count = db.execute(
        select(func.count()).select_from(Request).where(cond, Request.status == "pending")
    ).scalar() or 0

    approved_this_month = db.execute(
        select(func.count()).select_from(Request).where(
            cond,
            Request.status == "approved",
            extract("year", Request.updated_at) == now.year,
            extract("month", Request.updated_at) == now.month,
        )
    ).scalar() or 0

    rejected_count = db.execute(
        select(func.count()).select_from(Request).where(cond, Request.status == "rejected")
    ).scalar() or 0

    # avg days from request creation to step decision
    avg_step_subq = (
        select(ApprovalStep.request_id)
        .where(ApprovalStep.approver_id == current_user.id)
        .scalar_subquery()
    ) if current_user.role == "approver" else None

    avg_conds = [
        ApprovalStep.status.in_(["approved", "rejected"]),
        Request.company_id == current_user.company_id,
    ]
    if current_user.role == "requester":
        avg_conds.append(Request.requester_id == current_user.id)
    elif current_user.role == "approver":
        avg_conds.append(Request.id.in_(avg_step_subq))

    avg_result = db.execute(
        select(
            func.avg(
                func.extract("epoch", ApprovalStep.decided_at - Request.created_at) / 86400
            )
        )
        .select_from(ApprovalStep)
        .join(Request, Request.id == ApprovalStep.request_id)
        .where(*avg_conds)
    ).scalar()
    avg_approval_days = round(float(avg_result), 1) if avg_result else None

    # recent requests (last 5)
    recent_rows = db.execute(
        select(Request, RequestType.name.label("rt_name"))
        .join(RequestType, RequestType.id == Request.request_type_id)
        .where(cond)
        .order_by(Request.created_at.desc())
        .limit(5)
    ).all()
    recent_requests = [
        RecentRequest(
            id=row.Request.id,
            title=row.Request.title,
            status=row.Request.status,
            priority=row.Request.priority,
            request_type_name=row.rt_name,
            created_at=row.Request.created_at,
        )
        for row in recent_rows
    ]

    # by_status
    status_rows = db.execute(
        select(Request.status, func.count().label("count"))
        .where(cond)
        .group_by(Request.status)
    ).all()
    by_status = [StatusCount(status=r.status, count=r.count) for r in status_rows]

    # by_type top 5
    type_rows = db.execute(
        select(RequestType.name, func.count().label("count"))
        .join(Request, Request.request_type_id == RequestType.id)
        .where(cond)
        .group_by(RequestType.name)
        .order_by(func.count().desc())
        .limit(5)
    ).all()
    by_type = [TypeCount(name=r.name, count=r.count) for r in type_rows]

    # overdue (admin/auditor only)
    overdue_count = 0
    by_area: List[AreaCount] = []
    if current_user.role in ("admin", "auditor"):
        threshold = now - timedelta(days=3)
        overdue_count = db.execute(
            select(func.count()).select_from(Request).where(
                cond,
                Request.status == "pending",
                Request.created_at < threshold,
            )
        ).scalar() or 0

        area_rows = db.execute(
            select(Request.area, func.count().label("count"))
            .where(cond, Request.area.isnot(None), Request.area != "")
            .group_by(Request.area)
            .order_by(func.count().desc())
            .limit(5)
        ).all()
        by_area = [AreaCount(area=r.area, count=r.count) for r in area_rows]

    return DashboardStats(
        pending_count=pending_count,
        approved_this_month=approved_this_month,
        rejected_count=rejected_count,
        avg_approval_days=avg_approval_days,
        recent_requests=recent_requests,
        by_status=by_status,
        by_type=by_type,
        overdue_count=overdue_count,
        by_area=by_area,
    )
