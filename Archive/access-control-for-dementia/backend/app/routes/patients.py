from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from sqlalchemy.orm import Session
from ..models.user import User
from ..models.caregiver import Caregiver
from ..models.relationship import Relationship
from ..models.privacy_setting import PrivacySetting
from ..models.notification import Notification
from ..utils.db import get_db, SessionLocal
from ..models import User, Caregiver, PrivacySetting, Notification, EmergencyAccess, OverrideType
from ..auth.jwt_handler import get_current_user
from ..services.patient_data import get_patient_data_service
import random
from datetime import datetime, timedelta, timezone
from ..utils.shared_state import active_emergency_access, pending_dementia_stage_settings
import json

router = APIRouter()

# Add new dementia stage settings model
class DementiaStageSettingsModel:
    """Model for storing dementia stage settings per patient"""
    _settings = {}
    
    @classmethod
    def get_settings(cls, patient_id):
        if patient_id not in cls._settings:
            # Default settings for each dementia stage
            cls._settings[patient_id] = {
                1: {  # Mild
                    "stageId": 1,
                    "allowedAccessOptions": [1, 2, 3, 4, 5],  # All options
                    "allowedOverrideOptions": ["emergency_only", "prior_approval", "never"],  # All options
                    "requiresApproval": True
                },
                2: {  # Early
                    "stageId": 2,
                    "allowedAccessOptions": [1, 2, 3, 4, 5],  # All options
                    "allowedOverrideOptions": ["emergency_only", "prior_approval", "never"],  # All options
                    "requiresApproval": True
                },
                3: {  # Moderate
                    "stageId": 3,
                    "allowedAccessOptions": [1, 2, 3, 4],  # No explicit approval
                    "allowedOverrideOptions": ["emergency_only", "prior_approval"],  # No never
                    "requiresApproval": True
                },
                4: {  # Moderate-Late
                    "stageId": 4,
                    "allowedAccessOptions": [1, 2, 3],  # Only full, emergency, limited
                    "allowedOverrideOptions": ["emergency_only"],  # No prior approval
                    "requiresApproval": False
                },
                5: {  # Late
                    "stageId": 5,
                    "allowedAccessOptions": [1, 2],  # Only full access and emergency
                    "allowedOverrideOptions": ["emergency_only"],  # Limited options
                    "requiresApproval": False
                }
            }
        return cls._settings[patient_id]
    
    @classmethod
    def update_settings(cls, patient_id, settings):
        cls._settings[patient_id] = settings
        return cls._settings[patient_id]

def get_last_checkin(patient_id):
    # TODO: I need to implement actual check-in logic, currently hardcoded
    return "2 hours ago"

def get_last_privacy_update(patient_id):
    # TODO: I need to implement actual privacy update tracking, currently hardcoded
    return "Yesterday"

def get_privacy_settings(patient_id):
    # TODO: I need to implement actual privacy settings retrieval, currently hardcoded
    return {
        "healthData": "FULL",
        "locationData": "EMERGENCY_ONLY",
        "communicationData": "WITH_NOTIFICATION"
    }

def get_health_data(patient_id: int):
    """Get health data with standardized keys"""
    return {
        "heart_rate": f"{random.randint(60,100)} bpm",
        "breathing_rate": f"{random.randint(12,20)} breaths/min",
        "medication": "Next dose due in 2 hours"
    }

def get_routine_data(patient_id: int):
    """Get routine data with standardized keys"""
    return {
        "last_meal": "12:30 PM",
        "sleep_duration": f"{random.randint(6,9)} hours",
        "daily_steps": f"{random.randint(2000,6000)}"
    }

def get_communication_data(patient_id: int):
    """Get communication data with standardized keys"""
    return {
        "missed_calls": random.randint(0,3),
        "unread_messages": random.randint(0,5),
        "last_social_activity": "2 hours ago"
    }

def get_safety_data(patient_id: int):
    """Get safety data with standardized keys"""
    return {
        "smart_lock": "Locked",
        "motion_sensors": "Active",
        "camera": datetime.now().strftime("%H:%M")
    }

def standardize_key(key: str) -> str:
    """Convert a key to a standardized format for comparison"""
    return key.lower().replace(" ", "_")

def check_emergency_access(patient_id: int, data_type_id: int, caregiver_id: int) -> bool:
    db = None
    try:
        # Get the database session
        db = SessionLocal()
        
        # First check if this data type allows emergency access
        privacy_setting = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == patient_id,
            PrivacySetting.data_type_id == data_type_id
        ).first()
        
        if not privacy_setting:
            print(f"No privacy setting found for patient {patient_id}, data type {data_type_id}")
            return False
            
        # Check if this data type allows emergency access
        if privacy_setting.override_type != OverrideType.EMERGENCY:
            print(f"Data type {data_type_id} does not allow emergency access. Override type: {privacy_setting.override_type}")
            return False
            
        # Get active emergency access record
        emergency_access = db.query(EmergencyAccess).filter(
            EmergencyAccess.patient_id == patient_id,
            EmergencyAccess.caregiver_id == caregiver_id,
            EmergencyAccess.data_type_id == data_type_id,
            EmergencyAccess.expires_at > datetime.utcnow()
        ).first()
        
        if not emergency_access:
            print(f"No active emergency access found for patient {patient_id}, caregiver {caregiver_id}, data type {data_type_id}")
            return False
            
        print(f"Active emergency access found: expires at {emergency_access.expires_at}")
        return True
        
    except Exception as e:
        print(f"Error checking emergency access: {str(e)}")
        return False
    finally:
        if db:
            db.close()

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
                    "relationship": patient.relationship.relationship_name if patient.relationship else None,
                    "caregivers": [
                        {
                            "id": caregiver.id,
                            "name": caregiver.name,
                            "type": caregiver.type
                        }
                        for caregiver in patient.caregivers
                    ]
                }
                for patient in patients
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/patients/assigned")
async def get_assigned_patients(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Get all patients assigned to this caregiver
        assigned_patients = db.query(User).all()  # Temporarily show all patients
        
        patients_data = []
        for patient in assigned_patients:
            patient_info = {
                "id": patient.id,
                "name": patient.name,
                "username": patient.username,
                "age": patient.age,
                "dementia_stage": patient.dementia_stage.stage_name if patient.dementia_stage else "Unknown",
                "relationship": patient.relationship.relationship_name if patient.relationship else None,
            }
            
            privacy_settings = db.query(PrivacySetting).filter(
                PrivacySetting.user_id == patient.id
            ).all()
            
            settings_dict = {}
            for setting in privacy_settings:
                # Get the latest notification status for this data type
                latest_notification = db.query(Notification).filter(
                    Notification.user_id == patient.id,
                    Notification.caregiver_id == current_user["user_id"],
                    Notification.data_type == setting.data_type.type_name,
                    Notification.notification_type == "explicit_approval"
                ).order_by(Notification.created_at.desc()).first()

                settings_dict[str(setting.data_type_id)] = {
                    "dataTypeId": setting.data_type_id,
                    "accessLevelId": setting.access_level_id,
                    "overrideType": setting.override_type,
                    "specificDataFields": setting.specific_data_fields or [],
                    "status": latest_notification.status if latest_notification else "pending"
                }
            
            patient_service = get_patient_data_service(patient.id)
            patient_data = patient_service.get_all_data(
                requester_id=current_user["user_id"],
                is_self_access=False
            )
            
            # Filter data based on privacy settings
            filtered_data = {}
            for category in ["Health Data", "Safety Data", "Routine Data", "Communication Data"]:
                data_type_id = {
                    "Health Data": 1,
                    "Safety Data": 2,
                    "Routine Data": 3,
                    "Communication Data": 4
                }[category]
                
                setting = settings_dict.get(str(data_type_id))
                if setting:
                    # Check for emergency access
                    emergency_access = check_emergency_access(patient.id, data_type_id, current_user["user_id"])
                    has_emergency_access = emergency_access is not None
                    
                    if setting["accessLevelId"] == 5:  # Explicit Approval Required
                        if setting["status"] == "approved" or has_emergency_access:
                            filtered_data[category] = patient_data.get(category, {})
                        else:
                            filtered_data[category] = {}  # Empty category when not approved
                    else:
                        filtered_data[category] = patient_data.get(category, {})
                else:
                    filtered_data[category] = patient_data.get(category, {})
            
            full_patient_data = {
                **patient_info,
                **filtered_data,
                "privacySettings": {
                    "dataTypeSettings": settings_dict
                }
            }
            patients_data.append(full_patient_data)
        
        return {"patients": patients_data}
        
    except Exception as e:
        print(f"Error in get_assigned_patients: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{patient_id}/data")
async def get_patient_data(
    patient_id: int, 
    emergency_access: bool = False,
    data_type_id: int = None,
    expires_at: str = None,
    data_points: str = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Ensure we're dealing with the right user type
    user_type = current_user.get("type")
    user_id = current_user.get("user_id")
    
    # For debug purposes
    print(f"Emergency access: {emergency_access}")
    print(f"Data type ID: {data_type_id}")
    print(f"Expires at: {expires_at}")
    print(f"Data points: {data_points}")
    
    if user_type == "user":
        # Patients can only view their own data
        if patient_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied to this patient's data")
    
    elif user_type == "caregiver":
        # Check if this caregiver is assigned to this patient
        caregiver_assignment = db.query(Caregiver).filter(
            Caregiver.id == user_id,
            Caregiver.assigned_user_id == patient_id
        ).first()
        
        if not caregiver_assignment:
            raise HTTPException(status_code=403, detail="You are not assigned to this patient")
        
        # Check for active privacy override
        privacy_override_active = False
        privacy_override_key = f"privacy_override_{patient_id}_{user_id}"
        
        if privacy_override_key in active_emergency_access:
            override_data = active_emergency_access[privacy_override_key]
            if override_data.get("is_privacy_override") and "expires_at" in override_data:
                try:
                    # Get expiration time as timestamp
                    expires_at_dt = override_data["expires_at"]
                    if isinstance(expires_at_dt, str):
                        # Parse string to datetime, handling 'Z' suffix
                        expires_at_dt = datetime.fromisoformat(expires_at_dt.replace('Z', '+00:00'))
                    
                    # Get current time as timestamp
                    now = datetime.utcnow().replace(tzinfo=timezone.utc)
                    
                    # Compare timestamps
                    if expires_at_dt.timestamp() > now.timestamp():
                        privacy_override_active = True
                    else:
                        # Remove expired override
                        del active_emergency_access[privacy_override_key]
                except Exception as e:
                    print(f"Error checking privacy override expiration: {e}")
                    # Default to not active on error
                    privacy_override_active = False
    
    try:
        # Get patient data
        if user_type == "user":
            # Users see all their data
            patient_data = get_complete_patient_data(db, patient_id)
        else:  # caregiver
            # Get the patient's privacy settings
            privacy_settings = get_patient_privacy_settings(db, patient_id)
            
            # Check for emergency override
            emergency_override = False
            if emergency_access and data_type_id and expires_at:
                try:
                    # Parse expires_at (ensure it's timezone aware)
                    expires_at_str = expires_at
                    if 'Z' in expires_at_str:
                        # Handle UTC 'Z' suffix
                        expires_at_dt = datetime.fromisoformat(expires_at_str.replace('Z', '+00:00'))
                    else:
                        # Try to parse without timezone info
                        expires_at_dt = datetime.fromisoformat(expires_at_str)
                        # Add UTC timezone if needed
                        if expires_at_dt.tzinfo is None:
                            expires_at_dt = expires_at_dt.replace(tzinfo=timezone.utc)
                    
                    now = datetime.utcnow().replace(tzinfo=timezone.utc)
                    
                    # Compare using timestamps
                    if expires_at_dt.timestamp() > now.timestamp():
                        if data_points:
                            try:
                                data_points_list = json.loads(data_points)
                                emergency_override = {
                                    "data_type_id": data_type_id,
                                    "data_points": data_points_list
                                }
                                print(f"Successfully parsed emergency override: {emergency_override}")
                            except json.JSONDecodeError as e:
                                print(f"Error parsing data_points JSON: {e}")
                        else:
                            print("No data_points provided")
                    else:
                        print(f"Emergency access expired: {expires_at_dt} <= {now}")
                except Exception as e:
                    print(f"Error parsing expires_at or processing emergency access: {e}")
            
            # Get data with privacy settings applied (unless we have a privacy override)
            patient_data = get_filtered_patient_data(
                db, 
                patient_id, 
                privacy_settings if not privacy_override_active else None, 
                emergency_override
            )
            
            # Add privacy settings to the response if we have a privacy override
            if privacy_override_active:
                patient_data["privacySettingsEnabled"] = True
        
        # All checks passed, return the data
        return patient_data
        
    except Exception as e:
        print(f"Error in get_patient_data: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load patient data: {str(e)}")

# Helper functions to get patient data
def get_complete_patient_data(db: Session, patient_id: int):
    """Get complete patient data without any privacy filtering"""
    # Implementation would fetch all patient data
    # This is a simplified example
    return {
        "Health Data": {
            "Heart Rate": "72 bpm",
            "Blood Pressure": "120/80",
            "Glucose Level": "95 mg/dL",
            "Oxygen Saturation": "98%",
            "Medication Status": "Up to date"
        },
        "Safety Data": {
            "Location": "Home",
            "Last Movement": "10 minutes ago",
            "Fall Detection": "No falls detected",
            "Door Status": "Front door locked",
            "Smart Device Status": "All devices normal"
        },
        "Routine Data": {
            "Sleep Quality": "Good - 7.5 hours",
            "Last Meal": "Breakfast at 8:00 AM",
            "Exercise": "20 minute walk at 9:30 AM",
            "Medication Adherence": "Taken as prescribed",
            "Appointments": "Doctor visit tomorrow at 2:00 PM"
        },
        "Communication Data": {
            "Recent Calls": "Daughter (10:15 AM)",
            "Messages": "2 unread messages",
            "Social Activity": "Posted 1 update yesterday",
            "Video Calls": "None today",
            "Visitors": "Home nurse visit at 11:00 AM"
        },
        "Patient Info": {
            "id": patient_id,
            "name": "John Doe",  # Would be actual patient name
            "age": 78,
            "dementia_stage": "Mild"
        }
    }

def get_filtered_patient_data(db: Session, patient_id: int, privacy_settings=None, emergency_override=None):
    """Get patient data filtered by privacy settings"""
    # Get complete data first
    complete_data = get_complete_patient_data(db, patient_id)
    
    # Return complete data if no privacy settings (or we have privacy override)
    if privacy_settings is None:
        return complete_data
    
    # Filter based on privacy settings
    filtered_data = {}
    
    # Copy patient info (always accessible)
    if "Patient Info" in complete_data:
        filtered_data["Patient Info"] = complete_data["Patient Info"]
    
    # Map data types to their IDs
    data_type_map = {
        "Health Data": 1,
        "Safety Data": 2,
        "Routine Data": 3,
        "Communication Data": 4
    }
    
    for data_category, data_points in complete_data.items():
        # Skip patient info as it's already copied
        if data_category == "Patient Info":
            continue
        
        # Get data type ID for this category
        data_type_id = data_type_map.get(data_category)
        if not data_type_id:
            continue
        
        # Check if we have emergency override for this data type
        if emergency_override and emergency_override["data_type_id"] == data_type_id:
            # Include only specified data points if any
            if emergency_override["data_points"]:
                filtered_category = {}
                for point_name, point_value in data_points.items():
                    if point_name in emergency_override["data_points"]:
                        filtered_category[point_name] = point_value
                
                if filtered_category:
                    filtered_data[data_category] = filtered_category
            else:
                # Include all points if none specified
                filtered_data[data_category] = data_points
            
            continue
        
        # Check privacy setting for this data type
        setting = next((s for s in privacy_settings if s.data_type_id == data_type_id), None)
        
        if not setting:
            # No setting found for this data type, so hide it
            continue
        
        if setting.access_level_id == 1:  # Full Access
            # Include all data points
            filtered_data[data_category] = data_points
        
        elif setting.access_level_id == 4:  # Specific Data Only
            # Include only specified data points
            if hasattr(setting, 'specific_data_fields') and setting.specific_data_fields:
                filtered_category = {}
                for point_name, point_value in data_points.items():
                    if point_name in setting.specific_data_fields:
                        filtered_category[point_name] = point_value
                
                if filtered_category:
                    filtered_data[data_category] = filtered_category
        
        # Skip other privacy levels (Emergency Only, Limited with Approval, Explicit Approval)
    
    return filtered_data

def get_patient_privacy_settings(db: Session, patient_id: int):
    """Get all privacy settings for a patient"""
    return db.query(PrivacySetting).filter(PrivacySetting.user_id == patient_id).all()

@router.get("/patients/{patient_id}/dementia-stage-settings")
async def get_dementia_stage_settings(
    patient_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Get the patient
        patient = db.query(User).filter(User.id == patient_id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        
        # Get the dementia stage of the patient
        current_stage = patient.dementia_stage_id
        stage_name = patient.dementia_stage.stage_name if patient.dementia_stage else "Unknown"
        
        # Get settings for the patient
        settings = DementiaStageSettingsModel.get_settings(patient_id)
        
        return {
            "currentStage": current_stage,
            "stageName": stage_name,
            "settings": settings
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/patients/{patient_id}/dementia-stage-settings")
async def update_dementia_stage_settings(
    patient_id: int,
    settings_data: dict,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Get the patient
        patient = db.query(User).filter(User.id == patient_id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        
        # Get the current dementia stage of the patient
        current_stage = patient.dementia_stage_id
        
        # Update settings
        settings = settings_data.get("settings", {})
        
        # Check if patient approval is needed based on the dementia stage
        current_stage_settings = settings.get(str(current_stage), {})
        requires_approval = current_stage_settings.get("requiresApproval", True)
        
        # Update settings in different ways depending on approval requirements
        if requires_approval and current_user["type"] == "caregiver":
            # For stages that require approval (typically 1-3), store the pending settings
            # and create a notification for the patient
            
            # Store pending settings with a temporary key
            pending_key = f"pending_settings_{patient_id}_{current_user['user_id']}"
            # Store in a persistent way (using the database or a shared state)
            pending_dementia_stage_settings[pending_key] = {
                "settings": settings,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "caregiver_id": current_user["user_id"]
            }
            
            # Create notification for patient
            caregiver = db.query(Caregiver).filter(Caregiver.id == current_user["user_id"]).first()
            notification = Notification(
                user_id=patient_id,
                caregiver_id=current_user["user_id"],
                notification_type="dementia_stage_settings_update",
                data_type="Dementia Stage Settings",
                message=f"Your caregiver {caregiver.name} has updated your dementia stage settings. Please review and approve.",
                data_points="Dementia Stage Settings Update",  # Required field
                reason="Caregiver updated dementia stage settings",  # Required field
                duration_minutes=30,  # Default duration for review
                status="pending",
                created_at=datetime.now(timezone.utc)
            )
            db.add(notification)
            db.commit()
            
            return {
                "success": True,
                "message": "Dementia stage settings update sent for patient approval",
                "requiresApproval": True,
                "settings": settings
            }
        else:
            # For patient's own changes or stages 4-5 (late-stage dementia),
            # apply settings immediately without requiring approval
            updated_settings = DementiaStageSettingsModel.update_settings(patient_id, settings)
            
            # If it's a caregiver making changes for late-stage patient, create an informational notification
            if current_user["type"] == "caregiver" and not requires_approval:
                caregiver = db.query(Caregiver).filter(Caregiver.id == current_user["user_id"]).first()
                notification = Notification(
                    user_id=patient_id,
                    caregiver_id=current_user["user_id"],
                    notification_type="dementia_stage_settings_info",
                    data_type="Dementia Stage Settings",
                    message=f"Your caregiver {caregiver.name} has updated your dementia stage settings.",
                    data_points="Dementia Stage Settings Update",
                    reason="Caregiver updated dementia stage settings",
                    duration_minutes=0,
                    status="info",
                    created_at=datetime.now(timezone.utc)
                )
                db.add(notification)
                db.commit()
            
            return {
                "success": True,
                "message": "Dementia stage settings updated immediately",
                "requiresApproval": False,
                "settings": updated_settings
            }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e)) 