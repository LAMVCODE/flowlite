from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ApproverBrief(BaseModel):
    id: UUID
    name: str
    email: str

    class Config:
        from_attributes = True


class RequestTypeCreate(BaseModel):
    name: str = Field(min_length=2)
    description: Optional[str] = None
    default_approver_id: Optional[UUID] = None
    second_approver_id: Optional[UUID] = None


class RequestTypeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    default_approver_id: Optional[UUID] = None
    second_approver_id: Optional[UUID] = None


class RequestTypeResponse(BaseModel):
    id: UUID
    name: str
    description: Optional[str]
    is_active: bool
    created_at: datetime
    default_approver: Optional[ApproverBrief]
    second_approver: Optional[ApproverBrief]

    class Config:
        from_attributes = True
