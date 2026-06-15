import re
import time

from fastapi import HTTPException
from supabase import create_client

from app.config import settings

BUCKET_NAME = "request-files"
SIGNED_URL_EXPIRY = 3600
PREVIEWABLE_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/gif"}


def _client():
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)


def sanitize_filename(filename: str) -> str:
    filename = filename.strip()
    if "." in filename:
        name, dot, ext = filename.rpartition(".")
        ext = re.sub(r"[^\w]", "", ext)[:20]
    else:
        name, dot, ext = filename, "", ""
    name = re.sub(r"[^\w\-]", "_", name)
    name = re.sub(r"_+", "_", name).strip("_") or "archivo"
    name = name[:80]
    return f"{name}{dot}{ext}" if dot else name


def build_storage_path(company_id: str, request_id: str, filename: str) -> str:
    sanitized = sanitize_filename(filename)
    ts = int(time.time())
    return f"{company_id}/{request_id}/{ts}_{sanitized}"


def upload_file(file_bytes: bytes, storage_path: str, content_type: str) -> str:
    try:
        _client().storage.from_(BUCKET_NAME).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": content_type, "upsert": "false"},
        )
        return storage_path
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Servicio de archivos no disponible temporalmente",
        ) from exc


def get_signed_url(storage_path: str) -> str:
    try:
        res = _client().storage.from_(BUCKET_NAME).create_signed_url(
            path=storage_path,
            expires_in=SIGNED_URL_EXPIRY,
        )
        if isinstance(res, dict):
            url = res.get("signedURL") or res.get("signedUrl") or res.get("signed_url", "")
        else:
            url = getattr(res, "signed_url", None) or getattr(res, "signedURL", None) or ""
        if not url:
            raise ValueError("URL firmada vacía en respuesta de Storage")
        return url
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Servicio de archivos no disponible temporalmente",
        ) from exc


def get_preview_url(storage_path: str, mime_type: str) -> str:
    if mime_type not in PREVIEWABLE_MIME_TYPES:
        return get_signed_url(storage_path)
    try:
        res = _client().storage.from_(BUCKET_NAME).create_signed_url(
            path=storage_path,
            expires_in=SIGNED_URL_EXPIRY,
            options={"download": False},
        )
        if isinstance(res, dict):
            url = res.get("signedURL") or res.get("signedUrl") or res.get("signed_url", "")
        else:
            url = getattr(res, "signed_url", None) or getattr(res, "signedURL", None) or ""
        return url if url else get_signed_url(storage_path)
    except Exception:
        return get_signed_url(storage_path)


def delete_file(storage_path: str) -> bool:
    try:
        _client().storage.from_(BUCKET_NAME).remove([storage_path])
        return True
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Servicio de archivos no disponible temporalmente",
        ) from exc
