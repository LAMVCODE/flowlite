import uuid
from sqlalchemy import Boolean, Column, ForeignKey, String, Text, DateTime, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


class RequestType(Base):
    __tablename__ = "request_types"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id"))
    name = Column(String(255), nullable=False)
    description = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    default_approver_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    second_approver_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    default_approver = relationship("User", foreign_keys=[default_approver_id])
    second_approver = relationship("User", foreign_keys=[second_approver_id])
