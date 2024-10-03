from sqlalchemy import String, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from typing import List, TYPE_CHECKING
from .base import Base
from .notification import Notification
from .approval_request import ApprovalRequest
from .emergency_access import EmergencyAccess

if TYPE_CHECKING:
    from .user import User
    from .access_log import AccessLog

class Caregiver(Base):
    __tablename__ = 'caregivers'
    
    # Caregiver fields
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    username: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str] = mapped_column(String(255))
    type: Mapped[str] = mapped_column(String(255))
    assigned_user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    
    # Relationships
    assigned_user: Mapped["User"] = rel("User", back_populates="caregivers")
    access_logs: Mapped[List["AccessLog"]] = rel("AccessLog", back_populates="caregiver", cascade="all, delete-orphan")
    notifications: Mapped[list["Notification"]] = rel("Notification", back_populates="caregiver")
    approval_requests: Mapped[List["ApprovalRequest"]] = rel(
        "ApprovalRequest", 
        foreign_keys=[ApprovalRequest.caregiver_id],
        back_populates="caregiver", 
        cascade="all, delete-orphan"
    )
    emergency_access: Mapped[List["EmergencyAccess"]] = rel(
        "EmergencyAccess",
        foreign_keys=[EmergencyAccess.caregiver_id],
        back_populates="caregiver",
        cascade="all, delete-orphan"
    ) 