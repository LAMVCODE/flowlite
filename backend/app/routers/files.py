from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.dependencies import get_current_user
from app.models.file import RequestFile
from app.models.request import ApprovalStep, AuditLog, Request
from app.models.user import User
from app.schemas.file import FileList, FileResponse
from app.services import storage_service

router = APIRouter(prefix="/requests", tags=["files"])

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "image/jpeg",
    "image/png",
    "image/gif",
    "application/zip",
}

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_FILES_PER_REQUEST = 10


def _can_attach(current_user: User, req: Request, db: Session) -> bool:
    if req.company_id != current_user.company_id:
        return False
    if current_user.role == "admin":
        return True
    if current_user.role == "requester" and req.requester_id == current_user.id:
        return True
    if current_user.role == "approver":
        step = db.execute(
            select(ApprovalStep).where(
                ApprovalStep.request_id == req.id,
                ApprovalStep.approver_id == current_user.id,
            )
        ).scalar_one_or_none()
        return step is not None
    return False


def _can_view(current_user: User, req: Request, db: Session) -> bool:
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


def _build_file_response(f: RequestFile) -> FileResponse:
    return FileResponse(
        id=f.id,
        original_filename=f.original_filename,
        mime_type=f.mime_type,
        file_size=f.file_size,
        uploaded_at=f.uploaded_at,
        uploaded_by=f.uploaded_by,
        download_url=storage_service.get_signed_url(f.storage_path),
        preview_url=storage_service.get_preview_url(f.storage_path, f.mime_type),
    )


@router.post("/{request_id}/files", response_model=List[FileResponse], status_code=status.HTTP_201_CREATED)
def upload_files(
    request_id: UUID,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(select(Request).where(Request.id == request_id)).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if not _can_attach(current_user, req, db):
        raise HTTPException(status_code=403, detail="Sin permisos para adjuntar archivos a esta solicitud")
    if req.status in ("closed", "cancelled"):
        raise HTTPException(status_code=400, detail="No se pueden adjuntar archivos a solicitudes cerradas o canceladas")

    existing_count = db.execute(
        select(func.count()).select_from(RequestFile).where(RequestFile.request_id == request_id)
    ).scalar()
    if existing_count + len(files) > MAX_FILES_PER_REQUEST:
        raise HTTPException(
            status_code=400,
            detail=f"Máximo {MAX_FILES_PER_REQUEST} archivos por solicitud (actualmente tiene {existing_count})",
        )

    created_ids = []
    for upload in files:
        if upload.content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Tipo de archivo no permitido: {upload.filename} ({upload.content_type})",
            )
        file_bytes = upload.file.read()
        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"El archivo '{upload.filename}' supera el límite de 10MB",
            )

        storage_path = storage_service.build_storage_path(
            str(req.company_id), str(req.id), upload.filename or "archivo"
        )
        storage_service.upload_file(file_bytes, storage_path, upload.content_type)

        rf = RequestFile(
            request_id=req.id,
            uploaded_by_id=current_user.id,
            original_filename=upload.filename or "archivo",
            storage_path=storage_path,
            mime_type=upload.content_type,
            file_size=len(file_bytes),
        )
        db.add(rf)
        db.flush()
        created_ids.append(rf.id)

        db.add(AuditLog(
            request_id=req.id,
            actor_id=current_user.id,
            action="file_uploaded",
            detail=f"Archivo adjuntado: {upload.filename}",
        ))

    db.commit()

    fresh = db.execute(
        select(RequestFile).options(selectinload(RequestFile.uploaded_by))
        .where(RequestFile.id.in_(created_ids))
        .order_by(RequestFile.uploaded_at.asc())
    ).scalars().all()

    return [_build_file_response(f) for f in fresh]


@router.get("/{request_id}/files", response_model=FileList)
def list_files(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(select(Request).where(Request.id == request_id)).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if not _can_view(current_user, req, db):
        raise HTTPException(status_code=403, detail="Acceso denegado")

    files = db.execute(
        select(RequestFile).options(selectinload(RequestFile.uploaded_by))
        .where(RequestFile.request_id == request_id)
        .order_by(RequestFile.uploaded_at.asc())
    ).scalars().all()

    return FileList(items=[_build_file_response(f) for f in files])


@router.get("/{request_id}/files/{file_id}/download")
def download_file(
    request_id: UUID,
    file_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(select(Request).where(Request.id == request_id)).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if not _can_view(current_user, req, db):
        raise HTTPException(status_code=403, detail="Acceso denegado")

    rf = db.execute(
        select(RequestFile).where(
            RequestFile.id == file_id,
            RequestFile.request_id == request_id,
        )
    ).scalar_one_or_none()
    if not rf:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")

    url = storage_service.get_signed_url(rf.storage_path)
    return RedirectResponse(url=url, status_code=302)


@router.get("/{request_id}/files/{file_id}/preview")
def preview_file(
    request_id: UUID,
    file_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(select(Request).where(Request.id == request_id)).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if not _can_view(current_user, req, db):
        raise HTTPException(status_code=403, detail="Acceso denegado")

    rf = db.execute(
        select(RequestFile).where(
            RequestFile.id == file_id,
            RequestFile.request_id == request_id,
        )
    ).scalar_one_or_none()
    if not rf:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")

    url = storage_service.get_preview_url(rf.storage_path, rf.mime_type)
    return RedirectResponse(url=url, status_code=302)


@router.delete("/{request_id}/files/{file_id}")
def delete_file(
    request_id: UUID,
    file_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.execute(select(Request).where(Request.id == request_id)).scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    if req.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Acceso denegado")
    if current_user.role != "admin" and req.requester_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo el solicitante o un administrador pueden eliminar archivos")
    if req.status in ("closed", "approved", "cancelled"):
        raise HTTPException(
            status_code=400,
            detail="No se pueden eliminar archivos de solicitudes aprobadas, cerradas o canceladas",
        )

    rf = db.execute(
        select(RequestFile).where(
            RequestFile.id == file_id,
            RequestFile.request_id == request_id,
        )
    ).scalar_one_or_none()
    if not rf:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")

    original_filename = rf.original_filename
    storage_service.delete_file(rf.storage_path)

    db.delete(rf)
    db.add(AuditLog(
        request_id=req.id,
        actor_id=current_user.id,
        action="file_deleted",
        detail=f"Archivo eliminado: {original_filename}",
    ))
    db.commit()
    return {"message": "Archivo eliminado correctamente"}
