from sqlalchemy import Column, Integer, String, Text
from sqlalchemy.orm import relationship
from . import Base

class DataType(Base):
    __tablename__ = 'data_types'
    
    id = Column(Integer, primary_key=True)
    type_name = Column(String(255))
    description = Column(Text)
    
    privacy_settings = relationship("PrivacySetting", back_populates="data_type")
    access_logs = relationship("AccessLog", back_populates="data_type") 