from sqlalchemy import Column, Integer, String, Text
from sqlalchemy.orm import relationship
from . import Base

class Relationship(Base):
    __tablename__ = 'relationships'
    
    # Relationship fields
    id = Column(Integer, primary_key=True)
    relationship_name = Column(String(255))
    description = Column(Text)
    
    # Relationships
    users = relationship("User", back_populates="relationship")