from sqlalchemy import String, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from typing import List, TYPE_CHECKING
from .base import Base
from .notification import Notification
from .approval_request import ApprovalRequest
from .emergency_access import EmergencyAccess

if TYPE_CHECKING:
    from .privacy_setting import PrivacySetting
    from .access_log import AccessLog
    from .caregiver import Caregiver
    from .dementia_stage import DementiaStage
    from .relationship import Relationship
    from .notification_setting import NotificationSetting

class User(Base):
    __tablename__ = 'users'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    username: Mapped[str] = mapped_column(String(255), unique=True)
    password: Mapped[str]
    age: Mapped[int] = mapped_column()
    dementia_stage_id: Mapped[int] = mapped_column(ForeignKey('dementia_stages.id'))
    relationship_id: Mapped[int] = mapped_column(ForeignKey('relationships.id'))
    
    dementia_stage: Mapped["DementiaStage"] = rel("DementiaStage", back_populates="users")
    relationship: Mapped["Relationship"] = rel("Relationship", back_populates="users")
    privacy_settings: Mapped[List["PrivacySetting"]] = rel("PrivacySetting", back_populates="user", cascade="all, delete-orphan")
    access_logs: Mapped[List["AccessLog"]] = rel("AccessLog", back_populates="user", cascade="all, delete-orphan")
    caregivers: Mapped[List["Caregiver"]] = rel("Caregiver", back_populates="assigned_user", cascade="all, delete-orphan")
    notification_settings: Mapped[List["NotificationSetting"]] = rel(
        "NotificationSetting", 
        back_populates="user", 
        cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = rel("Notification", back_populates="user")
    approval_requests: Mapped[List["ApprovalRequest"]] = rel(
        "ApprovalRequest", 
        foreign_keys=[ApprovalRequest.patient_id],
        back_populates="patient", 
        cascade="all, delete-orphan"
    )
    emergency_access: Mapped[List["EmergencyAccess"]] = rel(
        "EmergencyAccess",
        foreign_keys=[EmergencyAccess.patient_id],
        back_populates="patient",
        cascade="all, delete-orphan"
    )