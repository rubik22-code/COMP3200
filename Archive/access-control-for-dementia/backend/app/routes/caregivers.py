from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..utils.db import get_db
from ..models import Caregiver
from ..auth.jwt_handler import get_current_user

router = APIRouter()

@router.get("/caregiver/profile")
async def get_caregiver_profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        if current_user.get("type") != "caregiver":
            raise HTTPException(status_code=403, detail="Only caregivers can access this endpoint")
            
        caregiver = db.query(Caregiver).filter(Caregiver.id == current_user["user_id"]).first()
        if not caregiver:
            raise HTTPException(status_code=404, detail="Caregiver not found")
            
        return {
            "id": caregiver.id,
            "name": caregiver.name,
            "username": caregiver.username,
            "type": caregiver.type,
            "assigned_user_id": caregiver.assigned_user_id
        }
    except Exception as e:
        print(f"Error getting caregiver profile: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/caregivers")
async def list_caregivers(db: Session = Depends(get_db)):
    try:
        caregivers = db.query(Caregiver).all()
        return {
            "caregivers": [
                {
                    "id": caregiver.id,
                    "name": caregiver.name,
                    "username": caregiver.username,
                    "type": caregiver.type,
                    "assigned_user_id": caregiver.assigned_user_id,
                    "assigned_user_name": caregiver.assigned_user.name,
                    "assigned_user_age": caregiver.assigned_user.age,
                    "assigned_user_stage": caregiver.assigned_user.dementia_stage.stage_name
                }
                for caregiver in caregivers
            ]
        }
    except Exception as e:
        print(f"Error: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")
