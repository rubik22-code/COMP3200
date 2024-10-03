from sqlalchemy import String, ForeignKey, ARRAY, Enum as SQLEnum, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from typing import TYPE_CHECKING, List, Optional
from .base import Base
from enum import Enum
from datetime import datetime

if TYPE_CHECKING:
    from .user import User
    from .data_type import DataType
    from .access_level import AccessLevel

class OverrideType(str, Enum):
    EMERGENCY_ONLY = "emergency_only"
    WITH_NOTIFICATION = "with_notification"
    PRIOR_APPROVAL = "prior_approval"
    CAREGIVER_DISCRETION = "caregiver_discretion"
    WHENEVER_NECESSARY = "whenever_necessary"
    AFTER_NOTIFICATION = "after_notification"
    NEVER = "never"

class PrivacySetting(Base):
    __tablename__ = 'privacy_settings'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    data_type_id: Mapped[int] = mapped_column(ForeignKey('data_types.id'))
    access_level_id: Mapped[int] = mapped_column(ForeignKey('access_levels.id'))
    override_type: Mapped[str] = mapped_column(SQLEnum(OverrideType))
    frequency: Mapped[str] = mapped_column(String(50))
    time_of_day: Mapped[str] = mapped_column(String(5))
    override_option: Mapped[bool] = mapped_column(default=True)
    requires_approval: Mapped[bool] = mapped_column(default=False)
    approval_status: Mapped[str] = mapped_column(String(50), default="pending")
    specific_data_fields: Mapped[List[str]] = mapped_column(ARRAY(String), default=[])
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    user: Mapped["User"] = rel("User", back_populates="privacy_settings")
    data_type: Mapped["DataType"] = rel("DataType", back_populates="privacy_settings")
    access_level: Mapped["AccessLevel"] = rel("AccessLevel", back_populates="privacy_settings")