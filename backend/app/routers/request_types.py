from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.dependencies import get_current_user
from app.models.request_type import RequestType
from app.models.user import User
from app.schemas.request_type import RequestTypeCreate, RequestTypeResponse, RequestTypeUpdate

router = APIRouter(prefix="/request-types", tags=["request-types"])


def require_admin(current_user: User) -> None:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere rol administrador")


def _validate_approver(approver_id: Optional[UUID], company_id, db: Session) -> None:
    if approver_id is None:
        return
    approver = db.execute(
        select(User).where(
            User.id == approver_id,
            User.company_id == company_id,
            User.role.in_(["approver", "admin"]),
            User.is_active == True,
        )
    ).scalar_one_or_none()
    if not approver:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El aprobador no existe, no pertenece a la empresa o no tiene el rol adecuado",
        )


def _reload(rt_id: UUID, db: Session) -> RequestType:
    return db.execute(
        select(RequestType)
        .options(
            selectinload(RequestType.default_approver),
            selectinload(RequestType.second_approver),
        )
        .where(RequestType.id == rt_id)
    ).scalar_one()


@router.get("", response_model=List[RequestTypeResponse])
def list_request_types(
    include_inactive: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conditions = [RequestType.company_id == current_user.company_id]
    if not include_inactive or current_user.role != "admin":
        conditions.append(RequestType.is_active == True)

    return db.execute(
        select(RequestType)
        .options(
            selectinload(RequestType.default_approver),
            selectinload(RequestType.second_approver),
        )
        .where(*conditions)
        .order_by(RequestType.name)
    ).scalars().all()


@router.post("", response_model=RequestTypeResponse, status_code=status.HTTP_201_CREATED)
def create_request_type(
    body: RequestTypeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    _validate_approver(body.default_approver_id, current_user.company_id, db)
    _validate_approver(body.second_approver_id, current_user.company_id, db)

    if (
        body.default_approver_id
        and body.second_approver_id
        and body.default_approver_id == body.second_approver_id
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El segundo aprobador debe ser diferente al primero",
        )

    existing = db.execute(
        select(RequestType).where(
            RequestType.company_id == current_user.company_id,
            RequestType.name == body.name,
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya existe un tipo con ese nombre")

    rt = RequestType(
        company_id=current_user.company_id,
        name=body.name,
        description=body.description,
        default_approver_id=body.default_approver_id,
        second_approver_id=body.second_approver_id,
    )
    db.add(rt)
    db.commit()

    return _reload(rt.id, db)


@router.put("/{rt_id}", response_model=RequestTypeResponse)
def update_request_type(
    rt_id: UUID,
    body: RequestTypeUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    rt = db.execute(
        select(RequestType).where(RequestType.id == rt_id, RequestType.company_id == current_user.company_id)
    ).scalar_one_or_none()
    if not rt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tipo de solicitud no encontrado")

    if body.name is not None:
        dup = db.execute(
            select(RequestType).where(
                RequestType.company_id == current_user.company_id,
                RequestType.name == body.name,
                RequestType.id != rt_id,
            )
        ).scalar_one_or_none()
        if dup:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya existe un tipo con ese nombre")
        rt.name = body.name
    if body.description is not None:
        rt.description = body.description
    if body.is_active is not None:
        rt.is_active = body.is_active
    if "default_approver_id" in body.model_fields_set:
        _validate_approver(body.default_approver_id, current_user.company_id, db)
        rt.default_approver_id = body.default_approver_id
    if "second_approver_id" in body.model_fields_set:
        _validate_approver(body.second_approver_id, current_user.company_id, db)
        rt.second_approver_id = body.second_approver_id

    # Validate both approvers are different after applying updates
    effective_first = rt.default_approver_id
    effective_second = rt.second_approver_id
    if effective_first and effective_second and effective_first == effective_second:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El segundo aprobador debe ser diferente al primero",
        )

    db.commit()
    return _reload(rt_id, db)


@router.delete("/{rt_id}")
def delete_request_type(
    rt_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    rt = db.execute(
        select(RequestType).where(RequestType.id == rt_id, RequestType.company_id == current_user.company_id)
    ).scalar_one_or_none()
    if not rt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tipo de solicitud no encontrado")

    from app.models.request import Request

    active_count = db.execute(
        select(func.count()).select_from(Request).where(
            Request.request_type_id == rt_id,
            ~Request.status.in_(["cancelled", "closed"]),
        )
    ).scalar()
    if active_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No se puede desactivar: tiene {active_count} solicitud(es) activa(s)",
        )

    rt.is_active = False
    db.commit()
    return {"message": "Tipo de solicitud desactivado"}
