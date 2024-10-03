from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..utils.db import get_db
from ..models import User

router = APIRouter()

@router.get("/patients")
async def list_patients(db: Session = Depends(get_db)):
    try:
        patients = db.query(User).all()
        return {
            "patients": [
                {
                    "id": patient.id,
                    "name": patient.name,
                    "username": patient.username,
                    "age": patient.age,
                    "dementia_stage": patient.dementia_stage.stage_name,
                    "relationship": patient.relationship.relationship_name
                }
                for patient in patients
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
