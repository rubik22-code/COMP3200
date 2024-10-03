from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import relationship as rel
from typing import List, TYPE_CHECKING
from .base import Base

if TYPE_CHECKING:
    from .user import User

class DementiaStage(Base):
    __tablename__ = 'dementia_stages'
    
    # Dementia stage fields
    id: Mapped[int] = mapped_column(primary_key=True)
    stage_name: Mapped[str] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(String(255))
    
    # Relationships
    users: Mapped[List["User"]] = rel("User", back_populates="dementia_stage")