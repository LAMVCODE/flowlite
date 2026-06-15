from datetime import datetime
from typing import List
from uuid import UUID

from pydantic import BaseModel


class UploaderBrief(BaseModel):
    id: UUID
    name: str

    class Config:
        from_attributes = True


class FileResponse(BaseModel):
    id: UUID
    original_filename: str
    mime_type: str
    file_size: int
    uploaded_at: datetime
    uploaded_by: UploaderBrief
    download_url: str
    preview_url: str


class FileList(BaseModel):
    items: List[FileResponse]
