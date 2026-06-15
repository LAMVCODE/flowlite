from datetime import date, datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.request import ApprovalStep, AuditLog, Request
from app.models.request_type import RequestType
from app.models.user import User
from app.schemas.request import (
    AuditLogEntry,
    ApprovalStepInfo,
    RequestCreate,
    RequestDetail,
    RequestList,
    RequestResponse,
    RequestUpdate,
)
from app.services import email_service

router = APIRouter(prefix="/requests", tags=["requests"])


class ApprovalAction(BaseModel):
    comment: Optional[str] = None


class RequiredCommentAction(BaseModel):
    comment: str = Field(min_length=10)


def _build_response(req: Request) -> RequestResponse:
    current_approver = None
    if req.approval_steps:
        pending = [s for s in req.approval_steps if s.status == "pending"]
        if pending:
            step = min(pending, key=lambda s: s.step_order)
            current_approver = step.approver
    return RequestResponse(
        id=req.id,
        title=req.title,
        description=req.description,
        priority=req.priority,
        area=req.area,
        required_date=req.required_date,
        status=req.status,
        created_at=req.created_at,
        updated_at=req.updated_at,
        requester=req.requester,
        request_type=req.request_type,
        current_approver=current_approver,
    )


def _build_detail(req: Request) -> RequestDetail:
    base = _build_response(req)
    return RequestDetail(
        **base.model_dump(),
        approval_steps=[ApprovalStepInfo.model_validate(s) for s in req.approval_steps],
        audit_log=[AuditLogEntry.model_validate(log) for log in req.audit_logs],
    )


def _base_conditions(current_user: User, db: Session) -> list:
    conds = [Request.company_id == current_user.company_id]
    if current_user.role == "requester":
        conds.append(Request.requester_id == current_user.id)
    elif current_user.role == "approver":
        ids = db.execute(
            select(ApprovalStep.request_id).where(ApprovalStep.approver_id == current_user.id)
        ).scalars().all()
        conds.append(Request.id.in_(ids) if ids else Request.id.is_(None))
    return conds


def _can_access(current_user: User, req: Request, db: Session) -> bool:
    if req.company_id != current_user.company_id:
        return False
    if current_user.role in ("admin", "auditor"):
        return True
    if current_user.role == "requester":
        return req.requester_id == current_user.id
    if current_user.role == "approver":
        step = db.execute(
            select(ApprovalStep).where(
                ApprovalStep.request_id == req.id,
                ApprovalStep.approver_id == current_user.id,
            )
        ).scalar_one_or_none()
        return step is not None
    return False


_LIST_OPTS = [
    selectinload(Request.requester),
    selectinload(Request.request_type),
    selectinload(Request.approval_steps).selectinload(ApprovalStep.approver),
]

_DETAIL_OPTS = _LIST_OPTS + [
    selectinload(Request.audit_logs).selectinload(AuditLog.actor),
]


def _reload_detail(request_id: UUID, db: Session) -> Request:
    return db.execute(
        select(Request).options(*_DETAIL_OPTS).where(Request.id == request_id)
    ).scalar_one()


@router.get("", response_model=RequestList)
def list_requests(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    priority: Optional[str] = None,
    request_type_id: Optional[UUID] = None,
    search: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conds = _base_conditions(current_user, db)
    if status:
        conds.append(Request.status == status)
    if priority:
        conds.append(Request.priority == priority)
    if request_type_id:
        conds.append(Request.request_type_id == request_type_id)
    if search:
        conds.append(Request.title.ilike(f"%{search}%"))
    if date_from:
        conds.append(func.date(Request.created_at) >= date_from)
    if date_to:
        conds.append(func.date(Request.created_at) <= date_to)

    total = db.execute(select(func.count()).select_from(Request).where(*conds)).scalar()
    reqs = db.execute(
        select(Request).options(*_LIST_OPTS).where(*conds)
        .order_by(Request.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    ).scalars().all()

    return RequestList(items=[_build_response(r) for r in reqs], total=total, page=page, per_page=per_page)


@router.get("/{request_id}", response_model=RequestDetail)
def get_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(
        select(Request).options(*_DETAIL_OPTS).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if not _can_access(current_user, req, db):
        raise HTTPException(status_code=403, detail="Acceso denegado")
    return _build_detail(req)


@router.post("", response_model=RequestResponse, status_code=status.HTTP_201_CREATED)
def create_request(
    body: RequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("admin", "requester", "approver"):
        raise HTTPException(status_code=403, detail="No tienes permisos para crear solicitudes")

    rt = db.execute(
        select(RequestType).where(
            RequestType.id == body.request_type_id,
            RequestType.company_id == current_user.company_id,
            RequestType.is_active == True,
        )
    ).scalar_one_or_none()
    if not rt:
        raise HTTPException(status_code=400, detail="Tipo de solicitud no válido o inactivo")

    req = Request(
        company_id=current_user.company_id,
        requester_id=current_user.id,
        request_type_id=body.request_type_id,
        title=body.title,
        description=body.description,
        priority=body.priority,
        area=body.area,
        required_date=body.required_date,
        status="draft",
    )
    db.add(req)
    db.flush()

    if rt.default_approver_id:
        db.add(ApprovalStep(
            request_id=req.id,
            approver_id=rt.default_approver_id,
            step_order=1,
            status="pending",
        ))
        if rt.second_approver_id:
            db.add(ApprovalStep(
                request_id=req.id,
                approver_id=rt.second_approver_id,
                step_order=2,
                status="waiting",
            ))

    db.add(AuditLog(request_id=req.id, actor_id=current_user.id, action="created", detail="Solicitud creada"))
    db.commit()

    req = db.execute(select(Request).options(*_LIST_OPTS).where(Request.id == req.id)).scalar_one()
    return _build_response(req)


@router.put("/{request_id}", response_model=RequestResponse)
def update_request(
    request_id: UUID,
    body: RequestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(
        select(Request).options(*_LIST_OPTS).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if req.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    if req.requester_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Sin permisos para editar esta solicitud")
    if req.status not in ("draft", "in_correction"):
        raise HTTPException(status_code=400, detail="Solo se pueden editar solicitudes en borrador o en corrección")

    if body.title is not None:
        req.title = body.title
    if body.description is not None:
        req.description = body.description
    if body.priority is not None:
        req.priority = body.priority
    if body.area is not None:
        req.area = body.area
    if body.required_date is not None:
        req.required_date = body.required_date
    if body.request_type_id is not None:
        req.request_type_id = body.request_type_id

    db.commit()
    req = db.execute(select(Request).options(*_LIST_OPTS).where(Request.id == req.id)).scalar_one()
    return _build_response(req)


@router.post("/{request_id}/submit")
def submit_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(
        select(Request).options(
            selectinload(Request.approval_steps).selectinload(ApprovalStep.approver)
        ).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if req.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    if req.requester_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Solo el solicitante o un administrador puede enviar esta solicitud")
    if req.status not in ("draft", "in_correction"):
        raise HTTPException(status_code=400, detail="Solo se pueden enviar solicitudes en borrador o en corrección")

    if req.status == "in_correction":
        for step in req.approval_steps:
            if step.status == "correction_requested":
                # Step 1 correction → back to pending; later step → back to waiting (sequential flow)
                step.status = "pending" if step.step_order == 1 else "waiting"
            elif step.status == "approved" and step.step_order == 1:
                # Step 1 was approved before step 2 requested correction; reset it
                step.status = "pending"

    pending_steps = [s for s in req.approval_steps if s.status == "pending"]
    if not pending_steps:
        raise HTTPException(
            status_code=400,
            detail="Esta solicitud no tiene aprobador asignado. Contacta al administrador para configurar el tipo de solicitud.",
        )

    # Capture email data before commit
    first_step = min(pending_steps, key=lambda s: s.step_order)
    _email = {
        "approver_email": first_step.approver.email if first_step.approver else None,
        "approver_name": first_step.approver.name if first_step.approver else None,
        "request_title": req.title,
        "request_id": str(req.id),
    }

    req.status = "pending"
    db.add(AuditLog(request_id=req.id, actor_id=current_user.id, action="submitted", detail="Enviada a aprobación"))
    db.commit()

    if _email["approver_email"]:
        email_service.notify_new_request_to_approver(
            approver_email=_email["approver_email"],
            approver_name=_email["approver_name"],
            requester_name=current_user.name,
            request_title=_email["request_title"],
            request_id=_email["request_id"],
            frontend_url=settings.FRONTEND_URL,
        )

    return {"message": "Solicitud enviada correctamente"}


@router.post("/{request_id}/approve", response_model=RequestDetail)
def approve_request(
    request_id: UUID,
    body: ApprovalAction,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("approver", "admin"):
        raise HTTPException(status_code=403, detail="Se requiere rol aprobador o administrador")

    req = db.execute(
        select(Request).options(
            selectinload(Request.requester),
            selectinload(Request.approval_steps).selectinload(ApprovalStep.approver),
        ).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req or req.company_id != current_user.company_id:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    step = next(
        (s for s in req.approval_steps if s.approver_id == current_user.id and s.status == "pending"),
        None,
    )
    if not step:
        raise HTTPException(status_code=400, detail="No tienes un paso de aprobación pendiente para esta solicitud")

    # Find next sequential step (waiting or already pending from a resubmit)
    next_step = next(
        (s for s in req.approval_steps
         if s.step_order == step.step_order + 1 and s.status in ("waiting", "pending")),
        None,
    )

    # Capture email data before commit
    _email = {
        "requester_email": req.requester.email,
        "requester_name": req.requester.name,
        "request_title": req.title,
    }
    _email_next = None
    _next_was_waiting = False
    if next_step and next_step.approver:
        _next_was_waiting = next_step.status == "waiting"
        _email_next = {
            "approver_email": next_step.approver.email,
            "approver_name": next_step.approver.name,
        }

    step.status = "approved"
    step.decided_at = datetime.now(timezone.utc)
    step.comment = body.comment

    if next_step:
        if _next_was_waiting:
            next_step.status = "pending"
        db.add(AuditLog(
            request_id=req.id,
            actor_id=current_user.id,
            action="approved_step1",
            detail=f"Aprobado por {current_user.name}. Pendiente segunda aprobación.",
        ))
        db.commit()

        if _email_next and _next_was_waiting:
            email_service.notify_second_approver(
                approver_email=_email_next["approver_email"],
                approver_name=_email_next["approver_name"],
                first_approver_name=current_user.name,
                requester_name=_email["requester_name"],
                request_title=_email["request_title"],
                request_id=str(request_id),
                frontend_url=settings.FRONTEND_URL,
            )
    else:
        req.status = "approved"
        db.add(AuditLog(
            request_id=req.id,
            actor_id=current_user.id,
            action="approved",
            detail=body.comment or "Solicitud aprobada",
        ))
        db.commit()

        email_service.notify_request_approved(
            requester_email=_email["requester_email"],
            requester_name=_email["requester_name"],
            approver_name=current_user.name,
            request_title=_email["request_title"],
            request_id=str(request_id),
            comment=body.comment,
            frontend_url=settings.FRONTEND_URL,
        )

    return _build_detail(_reload_detail(request_id, db))


@router.post("/{request_id}/reject", response_model=RequestDetail)
def reject_request(
    request_id: UUID,
    body: RequiredCommentAction,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("approver", "admin"):
        raise HTTPException(status_code=403, detail="Se requiere rol aprobador o administrador")

    req = db.execute(
        select(Request).options(
            selectinload(Request.requester),
            selectinload(Request.approval_steps),
        ).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req or req.company_id != current_user.company_id:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    step = next(
        (s for s in req.approval_steps if s.approver_id == current_user.id and s.status == "pending"),
        None,
    )
    if not step:
        raise HTTPException(status_code=400, detail="No tienes un paso de aprobación pendiente para esta solicitud")

    # Capture email data before commit
    _email = {
        "requester_email": req.requester.email,
        "requester_name": req.requester.name,
        "request_title": req.title,
    }

    step.status = "rejected"
    step.decided_at = datetime.now(timezone.utc)
    step.comment = body.comment
    req.status = "rejected"

    for s in req.approval_steps:
        if s.status == "waiting":
            s.status = "cancelled"

    db.add(AuditLog(
        request_id=req.id,
        actor_id=current_user.id,
        action="rejected",
        detail=body.comment,
    ))
    db.commit()

    email_service.notify_request_rejected(
        requester_email=_email["requester_email"],
        requester_name=_email["requester_name"],
        approver_name=current_user.name,
        request_title=_email["request_title"],
        request_id=str(request_id),
        comment=body.comment,
        frontend_url=settings.FRONTEND_URL,
    )

    return _build_detail(_reload_detail(request_id, db))


@router.post("/{request_id}/request-correction", response_model=RequestDetail)
def request_correction(
    request_id: UUID,
    body: RequiredCommentAction,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("approver", "admin"):
        raise HTTPException(status_code=403, detail="Se requiere rol aprobador o administrador")

    req = db.execute(
        select(Request).options(selectinload(Request.requester))
        .where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req or req.company_id != current_user.company_id:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    step = db.execute(
        select(ApprovalStep).where(
            ApprovalStep.request_id == request_id,
            ApprovalStep.approver_id == current_user.id,
            ApprovalStep.status == "pending",
        )
    ).scalar_one_or_none()
    if not step:
        raise HTTPException(status_code=400, detail="No tienes un paso de aprobación pendiente para esta solicitud")

    # Capture email data before commit
    _email = {
        "requester_email": req.requester.email,
        "requester_name": req.requester.name,
        "request_title": req.title,
    }

    step.status = "correction_requested"
    step.decided_at = datetime.now(timezone.utc)
    step.comment = body.comment
    req.status = "in_correction"

    db.add(AuditLog(
        request_id=req.id,
        actor_id=current_user.id,
        action="correction_requested",
        detail=body.comment,
    ))
    db.commit()

    email_service.notify_correction_requested(
        requester_email=_email["requester_email"],
        requester_name=_email["requester_name"],
        approver_name=current_user.name,
        request_title=_email["request_title"],
        request_id=str(request_id),
        comment=body.comment,
        frontend_url=settings.FRONTEND_URL,
    )

    return _build_detail(_reload_detail(request_id, db))


@router.post("/{request_id}/close")
def close_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("admin", "requester"):
        raise HTTPException(status_code=403, detail="Sin permisos para cerrar")

    req = db.execute(
        select(Request).options(selectinload(Request.requester))
        .where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req or req.company_id != current_user.company_id:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    if current_user.role == "requester" and req.requester_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes cerrar tus propias solicitudes")

    if req.status != "approved":
        raise HTTPException(status_code=400, detail="Solo se pueden cerrar solicitudes aprobadas")

    # Capture email data before commit
    _email = {
        "requester_email": req.requester.email,
        "requester_name": req.requester.name,
        "request_title": req.title,
    }

    req.status = "closed"
    db.add(AuditLog(request_id=req.id, actor_id=current_user.id, action="closed", detail="Solicitud cerrada"))
    db.commit()

    email_service.notify_request_closed(
        requester_email=_email["requester_email"],
        requester_name=_email["requester_name"],
        request_title=_email["request_title"],
        request_id=str(request_id),
        frontend_url=settings.FRONTEND_URL,
    )

    return {"message": "Solicitud cerrada correctamente"}


@router.post("/{request_id}/cancel")
def cancel_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(
        select(Request).options(
            selectinload(Request.approval_steps).selectinload(ApprovalStep.approver)
        ).where(Request.id == request_id)
    ).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if req.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    if req.requester_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Solo el solicitante o un administrador puede cancelar")
    if req.status not in ("draft", "pending"):
        raise HTTPException(status_code=400, detail="Solo se pueden cancelar solicitudes en borrador o pendientes")

    # Capture approver email before commit (notify only if there's an assigned approver)
    _notify_approver = None
    for step in req.approval_steps:
        if step.approver:
            _notify_approver = {
                "approver_email": step.approver.email,
                "approver_name": step.approver.name,
            }
            break

    _request_title = req.title

    req.status = "cancelled"
    db.add(AuditLog(request_id=req.id, actor_id=current_user.id, action="cancelled", detail="Solicitud cancelada"))
    db.commit()

    if _notify_approver:
        email_service.notify_request_cancelled(
            approver_email=_notify_approver["approver_email"],
            approver_name=_notify_approver["approver_name"],
            requester_name=current_user.name,
            request_title=_request_title,
            frontend_url=settings.FRONTEND_URL,
        )

    return {"message": "Solicitud cancelada"}
