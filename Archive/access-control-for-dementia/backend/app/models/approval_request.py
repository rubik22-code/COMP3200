from sqlalchemy import String, ForeignKey, DateTime, Boolean, Enum as SQLEnum, JSON
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from datetime import datetime
from typing import TYPE_CHECKING, Optional, List
from .base import Base
from enum import Enum

if TYPE_CHECKING:
    from .user import User
    from .caregiver import Caregiver

class ApprovalStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class ApprovalRequest(Base):
    __tablename__ = 'approval_requests'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    caregiver_id: Mapped[int] = mapped_column(ForeignKey('caregivers.id'))
    data_type_id: Mapped[int] = mapped_column()
    reason: Mapped[str] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(SQLEnum(ApprovalStatus), default=ApprovalStatus.PENDING)
    duration_minutes: Mapped[int] = mapped_column(default=5)  # Default 5 minutes
    specific_data_points: Mapped[List[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    is_privacy_settings_request: Mapped[bool] = mapped_column(default=False)
    
    # Relationships
    patient: Mapped["User"] = rel("User", foreign_keys=[patient_id], back_populates="approval_requests")
    caregiver: Mapped["Caregiver"] = rel("Caregiver", foreign_keys=[caregiver_id], back_populates="approval_requests") 