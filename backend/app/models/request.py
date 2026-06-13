import uuid
from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


class ApprovalStep(Base):
    __tablename__ = "approval_steps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(UUID(as_uuid=True), ForeignKey("requests.id"))
    approver_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    step_order = Column(Integer, nullable=False, default=1)
    status = Column(String(50), default="pending")
    comment = Column(Text)
    decided_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    approver = relationship("User", foreign_keys=[approver_id])
    request = relationship("Request", back_populates="approval_steps")


class Request(Base):
    __tablename__ = "requests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id"))
    requester_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    request_type_id = Column(UUID(as_uuid=True), ForeignKey("request_types.id"))
    title = Column(String(500), nullable=False)
    description = Column(Text)
    priority = Column(String(50), default="medium")
    area = Column(String(255))
    required_date = Column(Date)
    status = Column(String(50), default="draft")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    requester = relationship("User", foreign_keys=[requester_id])
    request_type = relationship("RequestType", foreign_keys=[request_type_id])
    approval_steps = relationship(
        "ApprovalStep",
        back_populates="request",
        order_by="ApprovalStep.step_order",
    )
    audit_logs = relationship(
        "AuditLog",
        back_populates="request",
        order_by="AuditLog.occurred_at",
    )
    files = relationship(
        "RequestFile",
        back_populates="request",
        order_by="RequestFile.uploaded_at",
    )


class AuditLog(Base):
    __tablename__ = "audit_log"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(UUID(as_uuid=True), ForeignKey("requests.id"))
    actor_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    action = Column(String(100), nullable=False)
    detail = Column(Text)
    occurred_at = Column(DateTime(timezone=True), server_default=func.now())

    actor = relationship("User", foreign_keys=[actor_id])
    request = relationship("Request", back_populates="audit_logs")
