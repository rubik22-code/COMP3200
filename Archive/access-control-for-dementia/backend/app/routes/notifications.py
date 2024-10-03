from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..utils.db import get_db
from ..models import Notification, ApprovalRequest, ApprovalStatus, DataType, Caregiver, User
from ..auth.jwt_handler import get_current_user
from typing import List, Dict
from pydantic import BaseModel
from datetime import datetime, timedelta
from ..utils.shared_state import approved_explicit_access

router = APIRouter()

class NotificationResponse(BaseModel):
    id: int
    message: str
    caregiver_name: str
    data_type: str
    data_points: str
    reason: str
    duration_minutes: int
    created_at: datetime
    read: bool
    type: str
    status: str

class NotificationUpdateRequest(BaseModel):
    notification_id: int
    approval_action: str  # "approve" or "reject"

@router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user.get("user_id")
    user_type = current_user.get("type")
    now = datetime.utcnow()
    
    print(f"Getting notifications for user_id={user_id}, user_type={user_type}")
    
    if user_type == "patient":
        notifications = db.query(Notification).filter(
            Notification.user_id == user_id,
            (Notification.scheduled_for.is_(None) | (Notification.scheduled_for <= now))
        ).order_by(Notification.created_at.desc()).all()
    elif user_type == "caregiver":
        notifications = db.query(Notification).filter(
            ((Notification.caregiver_id == user_id) | (Notification.user_id == user_id)),
            (Notification.scheduled_for.is_(None) | (Notification.scheduled_for <= now))
        ).order_by(Notification.created_at.desc()).all()
    else:
        raise HTTPException(status_code=403, detail="Invalid user type")
    
    print(f"Found {len(notifications)} notifications")
    
    result = []
    for notification in notifications:
        caregiver_name = "Unknown"
        try:
            if notification.caregiver_id:
                caregiver = db.query(Caregiver).filter(Caregiver.id == notification.caregiver_id).first()
                if caregiver:
                    caregiver_name = caregiver.name
        except Exception as e:
            print(f"Error getting caregiver name: {str(e)}")
        
        if notification.notification_type == "privacy_update":
            try:
                patient = db.query(User).filter(User.id == notification.caregiver_id).first()
                if patient:
                    caregiver_name = patient.name
            except Exception as e:
                print(f"Error getting patient name for privacy update: {str(e)}")
        
        notification_data = {
            "id": notification.id,
            "message": notification.message,
            "caregiver_name": caregiver_name,
            "data_type": notification.data_type,
            "data_points": notification.data_points,
            "reason": notification.reason,
            "duration_minutes": notification.duration_minutes,
            "created_at": notification.created_at,
            "read": notification.read,
            "type": notification.notification_type,
            "status": notification.status
        }
        
        print(f"Adding notification: id={notification.id}, type={notification.notification_type}, user_id={notification.user_id}, caregiver_id={notification.caregiver_id}")
        result.append(notification_data)
    
    return result

@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user.get("user_id")
    user_type = current_user.get("type")
    
    if user_type == "patient":
        notification = db.query(Notification).filter(
            Notification.id == notification_id,
            Notification.user_id == user_id
        ).first()
    elif user_type == "caregiver":
        notification = db.query(Notification).filter(
            Notification.id == notification_id,
            Notification.caregiver_id == user_id
        ).first()
    else:
        raise HTTPException(status_code=403, detail="Invalid user type")
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    notification.read = True
    db.commit()
    
    return {"status": "success"}

@router.post("/notifications/respond", response_model=Dict[str, str])
async def respond_to_notification(
    request: NotificationUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    notification = db.query(Notification).filter(
        Notification.id == request.notification_id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    if notification.user_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized to respond to this notification")
    
    if notification.notification_type == "dementia_stage_settings_update":
        notification.status = request.approval_action
        notification.read = True
        
        if request.approval_action == "approved":
            from ..utils.shared_state import pending_dementia_stage_settings
            from .patients import DementiaStageSettingsModel
            
            pending_key = f"pending_settings_{notification.user_id}_{notification.caregiver_id}"
            pending_data = pending_dementia_stage_settings.get(pending_key)
            
            if pending_data:
                DementiaStageSettingsModel.update_settings(
                    notification.user_id, 
                    pending_data["settings"]
                )
                
                pending_dementia_stage_settings.pop(pending_key, None)
            
            caregiver_notification = Notification(
                user_id=notification.caregiver_id,
                caregiver_id=notification.user_id,
                message=f"Your dementia stage settings update has been approved",
                data_type=notification.data_type,
                data_points=notification.data_points,
                reason="Settings update approved",
                duration_minutes=0,
                notification_type="approval_response",
                status="approved",
                created_at=datetime.utcnow()
            )
            db.add(caregiver_notification)
        else:
            from ..utils.shared_state import pending_dementia_stage_settings
            
            pending_key = f"pending_settings_{notification.user_id}_{notification.caregiver_id}"
            
            pending_dementia_stage_settings.pop(pending_key, None)
            
            caregiver_notification = Notification(
                user_id=notification.caregiver_id,
                caregiver_id=notification.user_id,
                message=f"Your dementia stage settings update has been rejected",
                data_type=notification.data_type,
                data_points=notification.data_points,
                reason="Settings update rejected",
                duration_minutes=0,
                notification_type="approval_response",
                status="rejected",
                created_at=datetime.utcnow()
            )
            db.add(caregiver_notification)
        
        db.commit()
        return {"status": "success", "message": f"Notification {request.approval_action}"}
    
    if notification.notification_type in ['explicit_approval', 'privacy_settings_access']:
        data_type = db.query(DataType).filter(DataType.type_name == notification.data_type).first()
        
        if not data_type:
            data_type_id = None
            if notification.data_type == "Privacy Settings" and "settings" in notification.data_points:
                for dt in db.query(DataType).all():
                    if dt.type_name in notification.data_points:
                        data_type_id = dt.id
                        break
        else:
            data_type_id = data_type.id
        
        approval_request = None
        if data_type_id:
            approval_request = db.query(ApprovalRequest).filter(
                ApprovalRequest.patient_id == notification.user_id,
                ApprovalRequest.caregiver_id == notification.caregiver_id,
                ApprovalRequest.data_type_id == data_type_id,
                ApprovalRequest.status == ApprovalStatus.PENDING
            ).order_by(ApprovalRequest.created_at.desc()).first()
        
        if not approval_request:
            approval_request = db.query(ApprovalRequest).filter(
                ApprovalRequest.patient_id == notification.user_id,
                ApprovalRequest.caregiver_id == notification.caregiver_id,
                ApprovalRequest.status == ApprovalStatus.PENDING
            ).order_by(ApprovalRequest.created_at.desc()).first()
        
        if approval_request:
            print(f"Approval request details: patient_id={approval_request.patient_id}, caregiver_id={approval_request.caregiver_id}, data_type_id={approval_request.data_type_id}")
            if request.approval_action == "approved":
                approval_request.status = ApprovalStatus.APPROVED
                expires_at = datetime.utcnow() + timedelta(minutes=approval_request.duration_minutes)
                approval_request.expires_at = expires_at
                
                explicit_key = f"{approval_request.patient_id}_{data_type_id}_{approval_request.caregiver_id}"
                approved_explicit_access[explicit_key] = {
                    "expires_at": expires_at,
                    "specific_data_points": approval_request.specific_data_points,
                    "data_type_id": data_type_id,
                    "status": "approved",
                    "approved_at": datetime.utcnow().isoformat(),
                    "is_privacy_settings_request": approval_request.is_privacy_settings_request
                }
                
                print(f"Storing explicit access with key: {explicit_key}")
                print(f"Explicit access data: {approved_explicit_access[explicit_key]}")
                
                caregiver_notification = Notification(
                    user_id=approval_request.caregiver_id,
                    caregiver_id=approval_request.patient_id,
                    message=f"Your request for access to {notification.data_type} has been approved",
                    data_type=notification.data_type,
                    data_points=notification.data_points,
                    reason="Request approved",
                    duration_minutes=approval_request.duration_minutes,
                    notification_type="approval_response",
                    status="approved"
                )
                db.add(caregiver_notification)
                
                event_type = "privacy_settings_access" if approval_request.is_privacy_settings_request else "explicit_approval"
                caregiver_event_data = {
                    "type": event_type,
                    "action": "approve",
                    "dataTypeId": data_type_id,
                    "message": f"Access to {notification.data_type} has been approved",
                    "expiresAt": expires_at.isoformat()
                }
                
            else:
                approval_request.status = ApprovalStatus.REJECTED
                
                caregiver_notification = Notification(
                    user_id=approval_request.caregiver_id,
                    caregiver_id=approval_request.patient_id,
                    message=f"Your request for access to {notification.data_type} has been rejected",
                    data_type=notification.data_type,
                    data_points=notification.data_points,
                    reason="Request rejected",
                    duration_minutes=0,
                    notification_type="approval_response",
                    status="rejected"
                )
                db.add(caregiver_notification)
                
                event_type = "privacy_settings_access" if approval_request.is_privacy_settings_request else "explicit_approval"
                caregiver_event_data = {
                    "type": event_type,
                    "action": "reject",
                    "dataTypeId": data_type_id,
                    "message": f"Access to {notification.data_type} has been rejected"
                }
    
    try:
        db.commit()
        return {"status": "success", "message": f"Notification marked as {request.approval_action}"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}") 