from sqlalchemy import String, ForeignKey, Time
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from typing import TYPE_CHECKING
from .base import Base

if TYPE_CHECKING:
    from .user import User

class NotificationFrequency(Base):
    __tablename__ = 'notification_frequencies'
    
    # Notification frequency fields
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(String(255))

class NotificationMethod(Base):
    __tablename__ = 'notification_methods'
    
    # Notification method fields
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(String(255))

class NotificationSetting(Base):
    __tablename__ = 'notification_settings'
    
    # Notification setting fields
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    frequency_id: Mapped[int] = mapped_column(ForeignKey('notification_frequencies.id'))
    method_id: Mapped[int] = mapped_column(ForeignKey('notification_methods.id'))
    preferred_time: Mapped[Time] = mapped_column(Time, nullable=True)
    
    # Relationships
    user: Mapped["User"] = rel("User", back_populates="notification_settings")
    frequency: Mapped[NotificationFrequency] = rel(NotificationFrequency)
    method: Mapped[NotificationMethod] = rel(NotificationMethod) 