from datetime import datetime
from enum import Enum
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr


class UserRole(str, Enum):
    admin = "admin"
    requester = "requester"
    approver = "approver"
    auditor = "auditor"


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: UserRole


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserResponse(BaseModel):
    id: UUID
    name: str
    email: EmailStr
    role: str
    is_active: bool
    company_id: Optional[UUID]
    created_at: datetime

    class Config:
        from_attributes = True


class UserList(BaseModel):
    items: List[UserResponse]
    total: int
    page: int
    per_page: int
