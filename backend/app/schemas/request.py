from datetime import date, datetime
from enum import Enum
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class Priority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"


class UserBrief(BaseModel):
    id: UUID
    name: str
    email: str

    class Config:
        from_attributes = True


class RequestTypeBrief(BaseModel):
    id: UUID
    name: str

    class Config:
        from_attributes = True


class ApprovalStepInfo(BaseModel):
    id: UUID
    approver: UserBrief
    step_order: int
    status: str
    comment: Optional[str]
    decided_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


class AuditLogEntry(BaseModel):
    id: UUID
    actor: UserBrief
    action: str
    detail: Optional[str]
    occurred_at: datetime

    class Config:
        from_attributes = True


class RequestCreate(BaseModel):
    title: str = Field(min_length=3, max_length=500)
    request_type_id: UUID
    description: Optional[str] = None
    priority: Priority = Priority.medium
    area: Optional[str] = None
    required_date: Optional[date] = None


class RequestUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=500)
    description: Optional[str] = None
    priority: Optional[Priority] = None
    area: Optional[str] = None
    required_date: Optional[date] = None
    request_type_id: Optional[UUID] = None


class RequestResponse(BaseModel):
    id: UUID
    title: str
    description: Optional[str]
    priority: str
    area: Optional[str]
    required_date: Optional[date]
    status: str
    created_at: datetime
    updated_at: datetime
    requester: UserBrief
    request_type: RequestTypeBrief
    current_approver: Optional[UserBrief]

    class Config:
        from_attributes = True


class RequestDetail(BaseModel):
    id: UUID
    title: str
    description: Optional[str]
    priority: str
    area: Optional[str]
    required_date: Optional[date]
    status: str
    created_at: datetime
    updated_at: datetime
    requester: UserBrief
    request_type: RequestTypeBrief
    current_approver: Optional[UserBrief]
    approval_steps: List[ApprovalStepInfo]
    audit_log: List[AuditLogEntry]


class RequestList(BaseModel):
    items: List[RequestResponse]
    total: int
    page: int
    per_page: int
