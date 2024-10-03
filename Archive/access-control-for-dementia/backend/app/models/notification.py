from sqlalchemy import String, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from datetime import datetime
from typing import TYPE_CHECKING
from .base import Base

if TYPE_CHECKING:
    from .user import User
    from .caregiver import Caregiver

class Notification(Base):
    __tablename__ = 'notifications'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    caregiver_id: Mapped[int] = mapped_column(ForeignKey('caregivers.id'))
    message: Mapped[str] = mapped_column(String(500))
    data_type: Mapped[str] = mapped_column(String(100))
    data_points: Mapped[str] = mapped_column(String(500))
    reason: Mapped[str] = mapped_column(String(500))
    duration_minutes: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    notification_type: Mapped[str] = mapped_column(String(50), default="emergency")  # 'emergency', 'explicit_approval', 'approval_response', 'privacy_update'
    status: Mapped[str] = mapped_column(String(50), default="pending")  # 'pending', 'approved', 'rejected'
    scheduled_for: Mapped[datetime] = mapped_column(DateTime, nullable=True)  # Time when the notification should be sent
    is_privacy_override: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Relationships
    user: Mapped["User"] = rel("User", back_populates="notifications")
    caregiver: Mapped["Caregiver"] = rel("Caregiver", back_populates="notifications") 