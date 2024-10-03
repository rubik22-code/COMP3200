from sqlalchemy import Column, Integer, String, Text
from sqlalchemy.orm import relationship
from . import Base

class AccessLevel(Base):
    __tablename__ = 'access_levels'
    
    id = Column(Integer, primary_key=True)
    access_level_name = Column(String(255))
    description = Column(Text)
    
    privacy_settings = relationship("PrivacySetting", back_populates="access_level")