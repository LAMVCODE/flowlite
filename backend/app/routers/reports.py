from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.dependencies import get_current_user
from app.models.request import ApprovalStep, Request
from app.models.request_type import RequestType
from app.models.user import User

router = APIRouter(prefix="/reports", tags=["reports"])


class RequestReportItem(BaseModel):
    id: UUID
    title: str
    status: str
    priority: str
    area: Optional[str]
    request_type_name: str
    requester_name: str
    approver_name: Optional[str]
    created_at: datetime
    decided_at: Optional[datetime]
    days_to_decide: Optional[float]


class StatusSummary(BaseModel):
    status: str
    count: int
    percentage: float


class TypeSummary(BaseModel):
    name: str
    count: int


class AreaSummary(BaseModel):
    area: str
    count: int


class MonthSummary(BaseModel):
    month: str
    count: int


class SummaryReport(BaseModel):
    total_requests: int
    by_status: List[StatusSummary]
    by_type: List[TypeSummary]
    by_area: List[AreaSummary]
    by_month: List[MonthSummary]
    avg_approval_days: Optional[float]
    fastest_approval_days: Optional[float]
    slowest_approval_days: Optional[float]


def _require_admin_or_auditor(current_user: User) -> None:
    if current_user.role not in ("admin", "auditor"):
        raise HTTPException(status_code=403, detail="Solo administradores y auditores pueden acceder a reportes")


@router.get("/requests", response_model=List[RequestReportItem])
def get_requests_report(
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    status: Optional[str] = Query(None),
    request_type_id: Optional[UUID] = Query(None),
    area: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin_or_auditor(current_user)

    conds = [Request.company_id == current_user.company_id]
    if date_from:
        conds.append(func.date(Request.created_at) >= date_from)
    if date_to:
        conds.append(func.date(Request.created_at) <= date_to)
    if status:
        conds.append(Request.status == status)
    if request_type_id:
        conds.append(Request.request_type_id == request_type_id)
    if area:
        conds.append(Request.area.ilike(f"%{area}%"))

    reqs = db.execute(
        select(Request)
        .options(
            selectinload(Request.requester),
            selectinload(Request.request_type),
            selectinload(Request.approval_steps).selectinload(ApprovalStep.approver),
        )
        .where(*conds)
        .order_by(Request.created_at.desc())
    ).scalars().all()

    result = []
    for req in reqs:
        # Find the most relevant decided step
        decided_step = None
        for step in sorted(req.approval_steps, key=lambda s: s.decided_at or datetime.min.replace(tzinfo=timezone.utc), reverse=True):
            if step.status in ("approved", "rejected"):
                decided_step = step
                break

        decided_at = decided_step.decided_at if decided_step else None
        approver_name = decided_step.approver.name if decided_step and decided_step.approver else None

        days_to_decide = None
        if decided_at and req.created_at:
            diff = (decided_at - req.created_at).total_seconds() / 86400
            days_to_decide = round(diff, 1)

        result.append(RequestReportItem(
            id=req.id,
            title=req.title,
            status=req.status,
            priority=req.priority,
            area=req.area,
            request_type_name=req.request_type.name,
            requester_name=req.requester.name,
            approver_name=approver_name,
            created_at=req.created_at,
            decided_at=decided_at,
            days_to_decide=days_to_decide,
        ))

    return result


@router.get("/summary", response_model=SummaryReport)
def get_summary_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin_or_auditor(current_user)
    company_id = current_user.company_id

    total_requests = db.execute(
        select(func.count()).select_from(Request).where(Request.company_id == company_id)
    ).scalar() or 0

    # by_status with percentage
    status_rows = db.execute(
        select(Request.status, func.count().label("count"))
        .where(Request.company_id == company_id)
        .group_by(Request.status)
    ).all()
    by_status = [
        StatusSummary(
            status=r.status,
            count=r.count,
            percentage=round(r.count / total_requests * 100, 1) if total_requests else 0.0,
        )
        for r in status_rows
    ]

    # by_type
    type_rows = db.execute(
        select(RequestType.name, func.count().label("count"))
        .join(Request, Request.request_type_id == RequestType.id)
        .where(Request.company_id == company_id)
        .group_by(RequestType.name)
        .order_by(func.count().desc())
    ).all()
    by_type = [TypeSummary(name=r.name, count=r.count) for r in type_rows]

    # by_area
    area_rows = db.execute(
        select(Request.area, func.count().label("count"))
        .where(Request.company_id == company_id, Request.area.isnot(None), Request.area != "")
        .group_by(Request.area)
        .order_by(func.count().desc())
    ).all()
    by_area = [AreaSummary(area=r.area, count=r.count) for r in area_rows]

    # by_month (last 6 months)
    six_months_ago = datetime.now(timezone.utc) - timedelta(days=180)
    month_rows = db.execute(
        select(
            func.to_char(Request.created_at, "YYYY-MM").label("month"),
            func.count().label("count"),
        )
        .where(Request.company_id == company_id, Request.created_at >= six_months_ago)
        .group_by(func.to_char(Request.created_at, "YYYY-MM"))
        .order_by(func.to_char(Request.created_at, "YYYY-MM"))
    ).all()
    by_month = [MonthSummary(month=r.month, count=r.count) for r in month_rows]

    # approval timing stats
    timing = db.execute(
        select(
            func.avg(func.extract("epoch", ApprovalStep.decided_at - Request.created_at) / 86400),
            func.min(func.extract("epoch", ApprovalStep.decided_at - Request.created_at) / 86400),
            func.max(func.extract("epoch", ApprovalStep.decided_at - Request.created_at) / 86400),
        )
        .select_from(ApprovalStep)
        .join(Request, Request.id == ApprovalStep.request_id)
        .where(
            ApprovalStep.status.in_(["approved", "rejected"]),
            Request.company_id == company_id,
        )
    ).one()

    def _round(v):
        return round(float(v), 1) if v is not None else None

    return SummaryReport(
        total_requests=total_requests,
        by_status=by_status,
        by_type=by_type,
        by_area=by_area,
        by_month=by_month,
        avg_approval_days=_round(timing[0]),
        fastest_approval_days=_round(timing[1]),
        slowest_approval_days=_round(timing[2]),
    )
