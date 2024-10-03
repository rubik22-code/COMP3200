from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Dict, Optional
from ..models import PrivacySetting, User, OverrideType, AccessLog, Notification, Caregiver, DataType, ApprovalRequest, ApprovalStatus, AccessLevel
from ..utils.db import get_db
from ..auth.jwt_handler import get_current_user
from datetime import datetime, timedelta, timezone
from ..utils.shared_state import active_emergency_access

router = APIRouter()

class DataTypeSetting(BaseModel):
    dataTypeId: int
    accessLevelId: int

class PrivacyPreferenceUpdate(BaseModel):
    dataTypeSettings: Dict[str, DataTypeSetting]
    frequency: str
    timeOfDay: str
    dayOfWeek: str
    overrideOption: bool

class EmergencyAccessRequest(BaseModel):
    patientId: int
    dataTypeId: int
    durationMinutes: int
    reason: str
    dataPoints: List[str]
    expiresAt: Optional[str] = None

class EmergencyAccessResponse(BaseModel):
    status: str
    reason: str
    expiresAt: str

class ExplicitApprovalRequest(BaseModel):
    patientId: int
    dataTypeId: int
    durationMinutes: int = 60
    reason: str
    dataPoints: List[str] = []

class ApprovalRequestResponse(BaseModel):
    id: int
    status: str
    message: str
    expiresAt: Optional[str] = None

class PrivacySettingsAccessRequest(BaseModel):
    caregiverId: int
    patientId: int
    dataTypeId: int
    reason: str
    durationMinutes: int = 60

def get_override_type(access_level_id: int) -> OverrideType:
    """Map access level IDs to their corresponding override types"""
    override_types = {
        1: OverrideType.CAREGIVER_DISCRETION,  # Full Access
        2: OverrideType.EMERGENCY_ONLY,        # Emergency Only
        3: OverrideType.WITH_NOTIFICATION,     # Limited with Approval
        4: OverrideType.PRIOR_APPROVAL,        # Specific Data Only
        5: OverrideType.NEVER                  # Explicit Approval Required
    }
    return override_types.get(access_level_id, OverrideType.EMERGENCY_ONLY)

@router.get("/users/{user_id}/privacy-settings")
async def get_privacy_settings(user_id: int, db: Session = Depends(get_db)):
    try:
        print(f"Getting privacy settings for user {user_id}")
        settings = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == user_id
        ).all()
        
        if not settings:
            print(f"No settings found for user {user_id}, returning defaults")
            # Create default settings in the database
            default_settings = [
                PrivacySetting(
                    user_id=user_id,
                    data_type_id=1,  # Health Data
                    access_level_id=2,
                    override_type=OverrideType.EMERGENCY_ONLY,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=False
                ),
                PrivacySetting(
                    user_id=user_id,
                    data_type_id=2,  # Safety Data
                    access_level_id=2,
                    override_type=OverrideType.EMERGENCY_ONLY,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=False
                ),
                PrivacySetting(
                    user_id=user_id,
                    data_type_id=3,  # Routine Data
                    access_level_id=3,
                    override_type=OverrideType.WITH_NOTIFICATION,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=True
                ),
                PrivacySetting(
                    user_id=user_id,
                    data_type_id=4,  # Communication Data
                    access_level_id=4,
                    override_type=OverrideType.PRIOR_APPROVAL,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=True
                )
            ]
            
            for setting in default_settings:
                db.add(setting)
            try:
                db.commit()
                settings = default_settings
            except Exception as e:
                db.rollback()
                print(f"Error creating default settings: {str(e)}")
                return {
                    "dataTypeSettings": {
                        "1": {"dataTypeId": 1, "accessLevelId": 2, "overrideType": OverrideType.EMERGENCY_ONLY, "specificDataFields": []},
                        "2": {"dataTypeId": 2, "accessLevelId": 2, "overrideType": OverrideType.EMERGENCY_ONLY, "specificDataFields": []},
                        "3": {"dataTypeId": 3, "accessLevelId": 3, "overrideType": OverrideType.WITH_NOTIFICATION, "specificDataFields": []},
                        "4": {"dataTypeId": 4, "accessLevelId": 4, "overrideType": OverrideType.PRIOR_APPROVAL, "specificDataFields": []}
                    },
                    "frequency": "daily",
                    "timeOfDay": "09:00"
                }
            
        print(f"Found {len(settings)} settings for user {user_id}")
        for setting in settings:
            print(f"Setting for data type {setting.data_type_id}: override_type={setting.override_type}, access_level={setting.access_level_id}")
        
        data_type_settings = {}
        frequency = "daily"
        time_of_day = "09:00"
        override_option = True

        for setting in settings:
            data_type_settings[str(setting.data_type_id)] = {
                "dataTypeId": setting.data_type_id,
                "accessLevelId": setting.access_level_id,
                "overrideType": setting.override_type,
                "specificDataFields": setting.specific_data_fields or []
            }
            # Update the frequency and time settings from the first setting
            frequency = setting.frequency
            time_of_day = setting.time_of_day
            override_option = setting.override_option
            
        return {
            "dataTypeSettings": data_type_settings,
            "frequency": frequency,
            "timeOfDay": time_of_day,
            "overrideOption": override_option
        }
    except Exception as e:
        print(f"Error getting privacy settings: {str(e)}")
        # Return default settings in case of error
        return {
            "dataTypeSettings": {
                "1": {"dataTypeId": 1, "accessLevelId": 2, "overrideType": OverrideType.EMERGENCY_ONLY, "specificDataFields": []},
                "2": {"dataTypeId": 2, "accessLevelId": 2, "overrideType": OverrideType.EMERGENCY_ONLY, "specificDataFields": []},
                "3": {"dataTypeId": 3, "accessLevelId": 3, "overrideType": OverrideType.WITH_NOTIFICATION, "specificDataFields": []},
                "4": {"dataTypeId": 4, "accessLevelId": 4, "overrideType": OverrideType.PRIOR_APPROVAL, "specificDataFields": []}
            },
            "frequency": "daily",
            "timeOfDay": "09:00"
        }

@router.post("/users/{user_id}/privacy-settings")
async def update_privacy_settings(
    user_id: int,
    settings: dict,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    try:
        # Get old settings to compare changes
        old_settings = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == user_id
        ).all()
        
        old_settings_dict = {}
        for setting in old_settings:
            old_settings_dict[setting.data_type_id] = {
                "accessLevelId": setting.access_level_id,
                "overrideType": setting.override_type
            }
        
        # Delete existing settings
        db.query(PrivacySetting).filter(
            PrivacySetting.user_id == user_id
        ).delete()

        # Keep track of changes
        changes = []

        for data_type_id, setting in settings["dataTypeSettings"].items():
            # Use the provided override type or get a default one based on access level
            override_type = setting.get("overrideType", get_override_type(setting["accessLevelId"]))
            
            # Convert string override_type to enum if needed
            if isinstance(override_type, str):
                try:
                    override_type = OverrideType(override_type)
                except ValueError:
                    override_type = get_override_type(setting["accessLevelId"])
            
            specific_fields = setting.get("specificDataFields", [])
            
            # Check if this is a change
            data_type_id_int = int(data_type_id)
            if data_type_id_int in old_settings_dict:
                old_setting = old_settings_dict[data_type_id_int]
                
                # If access level or override type changed
                if (old_setting["accessLevelId"] != setting["accessLevelId"] or 
                    old_setting["overrideType"] != override_type):
                    
                    # Get data type name
                    data_type = db.query(DataType).filter(DataType.id == data_type_id_int).first()
                    data_type_name = data_type.type_name if data_type else f"Data Type {data_type_id}"
                    
                    # Get access level name for old and new
                    old_access_level = db.query(AccessLevel).filter(AccessLevel.id == old_setting["accessLevelId"]).first()
                    new_access_level = db.query(AccessLevel).filter(AccessLevel.id == setting["accessLevelId"]).first()
                    
                    old_access_name = old_access_level.access_level_name if old_access_level else str(old_setting["accessLevelId"])
                    new_access_name = new_access_level.access_level_name if new_access_level else str(setting["accessLevelId"])
                    
                    changes.append(f"{data_type_name}: {old_access_name} → {new_access_name}")
            
            new_setting = PrivacySetting(
                user_id=user_id,
                data_type_id=int(data_type_id),
                access_level_id=setting["accessLevelId"],
                override_type=override_type,
                frequency=settings.get("frequency", "daily"),
                time_of_day=settings.get("timeOfDay", "09:00"),
                specific_data_fields=specific_fields,
                requires_approval=setting["accessLevelId"] in [3, 4, 5]
            )
            db.add(new_setting)

        db.commit()
        
        # If any changes were detected, create notifications for caregivers
        if changes and current_user["type"] == "patient":
            # Get caregivers for this patient
            print(f"Getting caregivers for patient ID {user_id}")
            
            # First try direct relationship
            caregivers = db.query(Caregiver).filter(Caregiver.assigned_user_id == user_id).all()
            
            # If no caregivers found, try getting through User object
            if not caregivers:
                print(f"No caregivers found via direct query, trying through User relationship")
                user = db.query(User).filter(User.id == user_id).first()
                if user and hasattr(user, 'caregivers'):
                    caregivers = user.caregivers
            
            print(f"Found {len(caregivers)} caregivers for patient ID {user_id}")
            for caregiver in caregivers:
                print(f"Caregiver: ID={caregiver.id}, Name={caregiver.name}, Assigned User ID={caregiver.assigned_user_id}")
            
            # Parse the time of day
            time_parts = settings.get("timeOfDay", "09:00").split(":")
            hour = int(time_parts[0])
            minute = int(time_parts[1])
            
            # Calculate the scheduled time based on frequency and time of day
            now = datetime.utcnow()
            scheduled_time = None
            
            # Schedule based on frequency
            if settings.get("frequency") == "immediately":
                scheduled_time = now
            else:
                # Set time for today
                scheduled_time = datetime(now.year, now.month, now.day, hour, minute)
                
                # If the time has already passed today, schedule for tomorrow
                if scheduled_time < now:
                    scheduled_time = scheduled_time + timedelta(days=1)
                
                # If weekly, adjust to the right day
                if settings.get("frequency") == "weekly":
                    day_of_week = settings.get("dayOfWeek", "monday").lower()
                    day_map = {"monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3, 
                              "friday": 4, "saturday": 5, "sunday": 6}
                    
                    if day_map.get(day_of_week, 0) != scheduled_time.weekday():
                        # Calculate days to add
                        days_to_add = (day_map.get(day_of_week, 0) - scheduled_time.weekday()) % 7
                        if days_to_add == 0:
                            days_to_add = 7
                        scheduled_time = scheduled_time + timedelta(days=days_to_add)
            
            # Create notifications for each caregiver
            for caregiver in caregivers:
                print(f"Creating notification for caregiver ID={caregiver.id}, Name={caregiver.name}")
                
                # For privacy updates, we reverse the caregiver_id (used as sender) and user_id (recipient)
                notification = Notification(
                    user_id=caregiver.id,         # The recipient is the caregiver
                    caregiver_id=user_id,         # The sender is the patient
                    message=f"Privacy settings updated by {current_user.get('name', 'Patient')}",
                    data_type="Privacy Settings",
                    data_points=", ".join(changes),
                    reason="Privacy preferences updated",
                    duration_minutes=0,
                    notification_type="privacy_update",
                    status="info",
                    scheduled_for=scheduled_time
                )
                db.add(notification)
                print(f"Notification added to session: user_id={notification.user_id}, caregiver_id={notification.caregiver_id}")
            
            db.commit()
            print("Notifications committed to database")
        
        return {"message": "Privacy settings updated successfully"}

    except Exception as e:
        db.rollback()
        print(f"Error updating privacy settings: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/access-request/{setting_id}/approve")
async def approve_access_request(
    setting_id: int,
    approval: bool,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    setting = db.query(PrivacySetting).filter(PrivacySetting.id == setting_id).first()
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
        
    if setting.user_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    setting.approval_status = "approved" if approval else "denied"
    db.commit()
    
    return {"message": f"Access request {setting.approval_status}"}

@router.get("/preferences")
async def get_privacy_preferences(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    try:
        user = db.query(User).filter(User.id == current_user["user_id"]).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        settings = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == user.id
        ).all()

        if not settings:
            return {
                "dataTypeSettings": {
                    "1": {"dataTypeId": 1, "accessLevelId": 3, "overrideType": "with_notification"},  # Limited with Approval by default
                    "2": {"dataTypeId": 2, "accessLevelId": 2, "overrideType": "emergency_only"},  # Emergency Only for safety data
                    "3": {"dataTypeId": 3, "accessLevelId": 4, "overrideType": "prior_approval"},  # Specific Data Only for routine
                    "4": {"dataTypeId": 4, "accessLevelId": 5, "overrideType": "never"}   # Explicit Approval for communication
                },
                "frequency": "daily",
                "timeOfDay": "09:00",
                "overrideOption": True
            }

        data_type_settings = {}
        frequency = "daily"
        time_of_day = "09:00"
        override_option = True

        for setting in settings:
            data_type_settings[str(setting.data_type_id)] = {
                "dataTypeId": setting.data_type_id,
                "accessLevelId": setting.access_level_id,
                "overrideType": setting.override_type,
                "specificDataFields": setting.specific_data_fields or []
            }
            # Update the frequency and time settings from the first setting
            frequency = setting.frequency
            time_of_day = setting.time_of_day
            override_option = setting.override_option
            
        return {
            "dataTypeSettings": data_type_settings,
            "frequency": frequency,
            "timeOfDay": time_of_day,
            "overrideOption": override_option
        }
        
    except Exception as e:
        print(f"Error getting privacy preferences: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/override-request")
async def request_override(
    patient_id: int,
    data_type_id: int,
    reason: str,
    is_emergency: bool,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    setting = db.query(PrivacySetting).filter(
        PrivacySetting.user_id == patient_id,
        PrivacySetting.data_type_id == data_type_id
    ).first()
    
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
        
    match setting.override_type:
        case OverrideType.EMERGENCY_ONLY:
            if not is_emergency:
                raise HTTPException(status_code=403, detail="Emergency access only")
            return {"status": "approved", "reason": "Emergency override"}
            
        case OverrideType.WITH_NOTIFICATION:
            # Send notification to user
            return {"status": "pending", "reason": "Notification sent"}
            
        case OverrideType.PRIOR_APPROVAL:
            # Check if conditions match pre-approval
            return {"status": "checking", "reason": "Checking pre-approval conditions"}
            
        case OverrideType.CAREGIVER_DISCRETION:
            return {"status": "approved", "reason": "Caregiver discretion"}
            
        case OverrideType.NEVER:
            raise HTTPException(status_code=403, detail="Override not allowed")

@router.get("/patients/{patient_id}/privacy-settings/timestamp")
async def get_privacy_timestamp(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get the timestamp of the last privacy setting update for a patient"""
    try:
        # First, ensure default settings exist for this patient
        settings = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == patient_id
        ).all()
        
        if not settings:
            # Create default settings
            default_settings = [
                PrivacySetting(
                    user_id=patient_id,
                    data_type_id=1,  # Health Data
                    access_level_id=2,
                    override_type=OverrideType.EMERGENCY_ONLY,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=False
                ),
                PrivacySetting(
                    user_id=patient_id,
                    data_type_id=2,  # Safety Data
                    access_level_id=2,
                    override_type=OverrideType.EMERGENCY_ONLY,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=False
                ),
                PrivacySetting(
                    user_id=patient_id,
                    data_type_id=3,  # Routine Data
                    access_level_id=3,
                    override_type=OverrideType.WITH_NOTIFICATION,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=True
                ),
                PrivacySetting(
                    user_id=patient_id,
                    data_type_id=4,  # Communication Data
                    access_level_id=4,
                    override_type=OverrideType.PRIOR_APPROVAL,
                    frequency="daily",
                    time_of_day="09:00",
                    specific_data_fields=[],
                    requires_approval=True
                )
            ]
            
            for setting in default_settings:
                db.add(setting)
            try:
                db.commit()
                settings = default_settings
            except Exception as e:
                db.rollback()
                print(f"Error creating default settings: {str(e)}")
                return {"lastUpdateTime": 0}
        
        # Get the latest privacy setting update timestamp
        latest_setting = settings[0] if settings else None
        
        if not latest_setting:
            return {"lastUpdateTime": 0}
            
        # If updated_at exists, use it; otherwise use current time
        if hasattr(latest_setting, 'updated_at') and latest_setting.updated_at:
            timestamp = int(latest_setting.updated_at.timestamp() * 1000)
        else:
            timestamp = int(datetime.utcnow().timestamp() * 1000)
            
        return {"lastUpdateTime": timestamp}
        
    except Exception as e:
        print(f"Error getting privacy timestamp: {str(e)}")
        return {"lastUpdateTime": int(datetime.utcnow().timestamp() * 1000)}

@router.post("/emergency-access", response_model=EmergencyAccessResponse)
async def request_emergency_access(
    request: EmergencyAccessRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Debug logging
    print(f"Current user: {current_user}")
    print(f"Request data: {request}")
    
    # Validate that the requester is a caregiver
    if current_user.get("type") != "caregiver":
        print(f"User type mismatch. Expected 'caregiver', got '{current_user.get('type')}'")
        raise HTTPException(status_code=403, detail="Only caregivers can request emergency access")
    
    # Get privacy settings for the patient and data type
    setting = db.query(PrivacySetting).filter(
        PrivacySetting.user_id == request.patientId,
        PrivacySetting.data_type_id == request.dataTypeId
    ).first()
    
    if not setting:
        print(f"No privacy setting found for patient {request.patientId} and data type {request.dataTypeId}")
        # Create default settings for this patient
        setting = PrivacySetting(
            user_id=request.patientId,
            data_type_id=request.dataTypeId,
            access_level_id=2,  # Emergency Only
            override_type=OverrideType.EMERGENCY_ONLY,
            frequency="daily",
            time_of_day="09:00",
            specific_data_fields=[],
            requires_approval=False
        )
        try:
            db.add(setting)
            db.commit()
        except Exception as e:
            db.rollback()
            print(f"Error creating default setting: {str(e)}")
            raise HTTPException(status_code=500, detail="Failed to create privacy setting")
    
    print(f"Found privacy setting: override_type={setting.override_type}, access_level_id={setting.access_level_id}")
    print(f"Override type type: {type(setting.override_type)}")
    print(f"Override type value: {setting.override_type}")
    
    # Convert string override_type to OverrideType enum if needed
    if isinstance(setting.override_type, str):
        try:
            setting.override_type = OverrideType(setting.override_type)
            db.commit()
        except ValueError as e:
            print(f"Error converting override_type: {str(e)}")
            # Set a default value
            setting.override_type = OverrideType.EMERGENCY_ONLY
            db.commit()
    
    # Check if emergency access is allowed based on access level
    # Emergency access is allowed for all access levels except Explicit Approval Required (5)
    if setting.access_level_id == 5:
        print(f"Emergency access not allowed for this data type (access_level_id: {setting.access_level_id})")
        error_msg = "Emergency access not allowed for data types requiring explicit approval"
        raise HTTPException(status_code=403, detail=error_msg)
    
    # Record the emergency access
    caregiver_id = current_user.get("user_id")
    
    # Ensure consistent UTC datetime handling
    if request.expiresAt:
        # If client provided expiresAt, parse it
        try:
            expires_at = datetime.fromisoformat(request.expiresAt.replace('Z', '+00:00'))
        except (ValueError, TypeError):
            # If parsing fails, calculate from duration
            expires_at = datetime.utcnow() + timedelta(minutes=request.durationMinutes)
            expires_at = expires_at.replace(tzinfo=timezone.utc)
    else:
        # Calculate from duration
        expires_at = datetime.utcnow() + timedelta(minutes=request.durationMinutes)
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    # Create an access log entry
    access_log = AccessLog(
        user_id=request.patientId,
        caregiver_id=caregiver_id,
        access_timestamp=datetime.utcnow(),
        data_type_id=request.dataTypeId,
        access_reason=request.reason,
        is_emergency=True
    )
    db.add(access_log)
    
    # Store the emergency access information
    key = f"{request.patientId}_{request.dataTypeId}_{caregiver_id}"
    active_emergency_access[key] = {
        "expires_at": expires_at,  # Store actual datetime object 
        "data_points": request.dataPoints
    }
    
    # If notification is required, send a notification to the patient
    if setting.override_type == OverrideType.WITH_NOTIFICATION:
        # Notifications would typically be sent here in production
        pass
    
    # Commit the changes to the database
    try:
        db.commit()

        # After successful commit, create a notification for the patient
        caregiver = db.query(Caregiver).filter(Caregiver.id == caregiver_id).first()
        data_type = db.query(DataType).filter(DataType.id == request.dataTypeId).first()
        
        if caregiver and data_type:
            notification = Notification(
                user_id=request.patientId,
                caregiver_id=caregiver_id,
                message=f"{caregiver.name} has requested emergency access to your {data_type.type_name}",
                data_type=data_type.type_name,
                data_points=", ".join(request.dataPoints),
                reason=request.reason,
                duration_minutes=request.durationMinutes
            )
            db.add(notification)
            db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    return {
        "status": "approved",
        "reason": "Emergency access granted",
        "expiresAt": expires_at.isoformat()
    }

@router.post("/emergency-access/privacy-override", response_model=EmergencyAccessResponse)
async def request_privacy_override_access(
    request: EmergencyAccessRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Debug logging
    print(f"Privacy Override Request - Current user: {current_user}")
    print(f"Privacy Override Request data: {request}")
    
    # Validate that the requester is a caregiver
    if current_user.get("type") != "caregiver":
        print(f"User type mismatch. Expected 'caregiver', got '{current_user.get('type')}'")
        raise HTTPException(status_code=403, detail="Only caregivers can request privacy settings override")
    
    # Record the emergency access
    caregiver_id = current_user.get("user_id")
    
    # Ensure consistent UTC datetime handling
    if request.expiresAt:
        # If client provided expiresAt, parse it
        try:
            expires_at = datetime.fromisoformat(request.expiresAt.replace('Z', '+00:00'))
        except (ValueError, TypeError):
            # If parsing fails, calculate from duration
            expires_at = datetime.utcnow() + timedelta(minutes=request.durationMinutes)
            expires_at = expires_at.replace(tzinfo=timezone.utc)
    else:
        # Calculate from duration
        expires_at = datetime.utcnow() + timedelta(minutes=request.durationMinutes)
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    # Create an access log entry
    access_log = AccessLog(
        user_id=request.patientId,
        caregiver_id=caregiver_id,
        access_timestamp=datetime.utcnow(),
        data_type_id=request.dataTypeId,
        access_reason=request.reason,
        is_emergency=True,
        is_privacy_override=True
    )
    db.add(access_log)
    
    # Store the privacy override information - special case for privacy settings
    key = f"privacy_override_{request.patientId}_{caregiver_id}"
    active_emergency_access[key] = {
        "expires_at": expires_at,  # Store actual datetime object
        "is_privacy_override": True
    }
    
    # Commit the changes to the database
    try:
        db.commit()

        # After successful commit, create a notification for the patient
        caregiver = db.query(Caregiver).filter(Caregiver.id == caregiver_id).first()
        
        if caregiver:
            notification = Notification(
                user_id=request.patientId,
                caregiver_id=caregiver_id,
                message=f"{caregiver.name} has requested emergency access to override your privacy settings",
                data_type="Privacy Settings",
                data_points="Privacy Preferences Access",
                reason=request.reason,
                duration_minutes=request.durationMinutes,
                is_privacy_override=True
            )
            db.add(notification)
            db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    return {
        "status": "approved",
        "reason": "Privacy settings override granted",
        "expiresAt": expires_at.isoformat()
    }

@router.post("/explicit-approval-request", response_model=ApprovalRequestResponse)
async def request_explicit_approval(
    request: ExplicitApprovalRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Validate the requester is a caregiver
    if current_user.get("type") != "caregiver":
        raise HTTPException(status_code=403, detail="Only caregivers can request explicit approval")
    
    # Get privacy settings for this data type
    setting = db.query(PrivacySetting).filter(
        PrivacySetting.user_id == request.patientId,
        PrivacySetting.data_type_id == request.dataTypeId
    ).first()
    
    # Set request type based on access level
    request_type = "explicit_approval"
    if setting and setting.access_level_id == 3:
        request_type = "limited_approval"
    
    # Check if there's already a pending request for this data type
    existing_request = db.query(ApprovalRequest).filter(
        ApprovalRequest.patient_id == request.patientId,
        ApprovalRequest.caregiver_id == current_user["user_id"],
        ApprovalRequest.data_type_id == request.dataTypeId,
        ApprovalRequest.status == ApprovalStatus.PENDING
    ).first()
    
    if existing_request:
        return {
            "id": existing_request.id,
            "status": "pending",
            "message": "A request for this data is already pending",
            "expiresAt": None
        }
    
    # Create a new approval request
    approval_request = ApprovalRequest(
        patient_id=request.patientId,
        caregiver_id=current_user["user_id"],
        data_type_id=request.dataTypeId,
        reason=request.reason,
        duration_minutes=request.durationMinutes,
        specific_data_points=request.dataPoints,
        status=ApprovalStatus.PENDING
    )
    
    db.add(approval_request)
    
    # Create a notification for the patient
    caregiver = db.query(Caregiver).filter(Caregiver.id == current_user["user_id"]).first()
    data_type = db.query(DataType).filter(DataType.id == request.dataTypeId).first()
    
    if caregiver and data_type:
        notification = Notification(
            user_id=request.patientId,
            caregiver_id=caregiver.id,
            message=f"{caregiver.name} has requested access to your {data_type.type_name}",
            data_type=data_type.type_name,
            data_points=", ".join(request.dataPoints) if request.dataPoints else "All data in this category",
            reason=request.reason,
            duration_minutes=request.durationMinutes,
            notification_type="explicit_approval"  # New field to differentiate from emergency notifications
        )
        db.add(notification)
    
    try:
        db.commit()
        return {
            "id": approval_request.id,
            "status": "pending",
            "message": "Request submitted successfully",
            "expiresAt": None
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@router.get("/access-approvals")
async def get_access_approvals(
    caregiver_id: int,
    patient_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Validate that the requester is authorized
    if current_user.get("user_id") != caregiver_id and current_user.get("user_id") != patient_id:
        raise HTTPException(status_code=403, detail="Not authorized to access these approvals")
    
    # Get all approval requests for this caregiver-patient pair
    approval_requests = db.query(ApprovalRequest).filter(
        ApprovalRequest.caregiver_id == caregiver_id,
        ApprovalRequest.patient_id == patient_id,
        ApprovalRequest.status == ApprovalStatus.APPROVED
    ).all()
    
    # Format the response
    result = []
    for request in approval_requests:
        result.append({
            "id": request.id,
            "caregiver_id": request.caregiver_id,
            "patient_id": request.patient_id,
            "data_type_id": request.data_type_id,
            "status": request.status,
            "created_at": request.created_at.isoformat(),
            "expires_at": request.expires_at.isoformat() if request.expires_at else None,
            "specific_data_points": request.specific_data_points,
            "is_privacy_settings_request": request.is_privacy_settings_request
        })
    
    return result

@router.post("/privacy-settings-access-request")
async def request_privacy_settings_access(
    request: PrivacySettingsAccessRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Validate that the requester is a caregiver
    if current_user.get("type") != "caregiver" or current_user.get("user_id") != request.caregiverId:
        raise HTTPException(status_code=403, detail="Only caregivers can request access to privacy settings")
    
    # Get the privacy setting for this data type
    setting = db.query(PrivacySetting).filter(
        PrivacySetting.user_id == request.patientId,
        PrivacySetting.data_type_id == request.dataTypeId
    ).first()
    
    if not setting:
        raise HTTPException(status_code=404, detail="Privacy setting not found")
    
    # Check if the override type is set to "with prior approval"
    if setting.override_type != "prior_approval":
        raise HTTPException(
            status_code=400, 
            detail="Access request is only applicable for settings with 'prior approval' requirement"
        )
    
    # Check if there's already a pending request for this data type
    existing_request = db.query(ApprovalRequest).filter(
        ApprovalRequest.patient_id == request.patientId,
        ApprovalRequest.caregiver_id == request.caregiverId,
        ApprovalRequest.data_type_id == request.dataTypeId,
        ApprovalRequest.status == ApprovalStatus.PENDING
    ).first()
    
    if existing_request:
        return {
            "id": existing_request.id,
            "status": "pending",
            "message": "A request for this data type is already pending"
        }
    
    # Create a new approval request specifically for privacy settings
    approval_request = ApprovalRequest(
        patient_id=request.patientId,
        caregiver_id=request.caregiverId,
        data_type_id=request.dataTypeId,
        reason=request.reason,
        duration_minutes=request.durationMinutes,
        status=ApprovalStatus.PENDING,
        specific_data_points=["privacy_settings"],  # Special marker for privacy settings access
        is_privacy_settings_request=True  # Add this field to the model if it doesn't exist
    )
    
    db.add(approval_request)
    
    # Create a notification for the patient
    caregiver = db.query(Caregiver).filter(Caregiver.id == request.caregiverId).first()
    data_type = db.query(DataType).filter(DataType.id == request.dataTypeId).first()
    
    if caregiver and data_type:
        notification = Notification(
            user_id=request.patientId,
            caregiver_id=caregiver.id,
            message=f"{caregiver.name} has requested access to modify your privacy settings for {data_type.type_name}",
            data_type="Privacy Settings",
            data_points=f"{data_type.type_name} settings",
            reason=request.reason,
            duration_minutes=request.durationMinutes,
            notification_type="privacy_settings_access"
        )
        db.add(notification)
    
    try:
        db.commit()
        return {
            "id": approval_request.id,
            "status": "pending",
            "message": "Request submitted successfully"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@router.post("/notifications", response_model=Dict[str, str])
async def create_notification(
    notification_data: dict,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Create notification from the data
        notification = Notification(
            user_id=notification_data.get("patient_id") or notification_data.get("user_id"),
            caregiver_id=notification_data.get("caregiver_id"),
            message=notification_data.get("message"),
            data_type=notification_data.get("data_type"),
            data_points=notification_data.get("data_points"),
            reason=notification_data.get("reason", "Privacy settings update"),
            duration_minutes=notification_data.get("duration_minutes", 0),
            notification_type=notification_data.get("type"),
            status=notification_data.get("status", "info")
        )
        db.add(notification)
        db.commit()
        return {"status": "success", "message": "Notification created successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating notification: {str(e)}")
