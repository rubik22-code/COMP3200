from sqlalchemy import String, ForeignKey, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from datetime import datetime
from typing import TYPE_CHECKING
from .base import Base

if TYPE_CHECKING:
    from .user import User
    from .caregiver import Caregiver
    from .data_type import DataType

class AccessLog(Base):
    __tablename__ = 'access_logs'
    
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    caregiver_id: Mapped[int] = mapped_column(ForeignKey('caregivers.id'))
    data_type_id: Mapped[int] = mapped_column(ForeignKey('data_types.id'))
    access_timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    access_reason: Mapped[str] = mapped_column(String(255))
    is_emergency: Mapped[bool] = mapped_column(default=False)
    is_privacy_override: Mapped[bool] = mapped_column(default=False)
    
    # Relationships
    user: Mapped["User"] = rel("User", back_populates="access_logs")
    caregiver: Mapped["Caregiver"] = rel("Caregiver", back_populates="access_logs")
    data_type: Mapped["DataType"] = rel("DataType", back_populates="access_logs")