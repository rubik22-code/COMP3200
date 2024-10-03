from sqlalchemy import String, ForeignKey, DateTime, JSON
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from datetime import datetime
from typing import TYPE_CHECKING, List
from .base import Base

if TYPE_CHECKING:
    from .user import User
    from .caregiver import Caregiver

class EmergencyAccess(Base):
    __tablename__ = 'emergency_access'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    caregiver_id: Mapped[int] = mapped_column(ForeignKey('caregivers.id'))
    data_type_id: Mapped[int] = mapped_column()
    reason: Mapped[str] = mapped_column(String(500))
    data_points: Mapped[List[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    
    # Relationships
    patient: Mapped["User"] = rel("User", foreign_keys=[patient_id], back_populates="emergency_access")
    caregiver: Mapped["Caregiver"] = rel("Caregiver", foreign_keys=[caregiver_id], back_populates="emergency_access") 