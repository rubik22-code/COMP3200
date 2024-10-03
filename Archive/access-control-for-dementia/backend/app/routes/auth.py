from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from ..utils.db import get_db
from ..models import User, Caregiver, AccessLevel, PrivacySetting, DataType, AccessLog, DementiaStage, ApprovalRequest, ApprovalStatus, Notification
from ..auth.jwt_handler import create_access_token, verify_token
from fastapi.responses import JSONResponse
import random
from datetime import datetime
from ..services.patient_data import get_patient_data_service, PatientDataService
import logging
from ..utils.shared_state import active_emergency_access, approved_explicit_access
import json

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

logger = logging.getLogger(__name__)

def check_emergency_access(patient_id: int, data_type_id: int, caregiver_id: int) -> dict | None:
    """Check for valid emergency access for the given patient, data type, and caregiver"""
    key = f"{patient_id}_{data_type_id}_{caregiver_id}"
    
    if key in active_emergency_access:
        access_info = active_emergency_access[key]
        if datetime.utcnow() < access_info["expires_at"]:
            return access_info
        else:
            del active_emergency_access[key]
    
    return None

@router.post("/token")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    try:
        print(f"Login attempt - username: {form_data.username}, scopes: {form_data.scopes}")
        user_type = form_data.scopes[0] if form_data.scopes else None
        print(f"User type from scopes: {user_type}")

        if form_data.username == "admin":
            if form_data.password == "admin":
                access_token = create_access_token(
                    data={
                        "sub": "admin",
                        "type": "Doctor",
                        "user_id": 0,
                        "assigned_user_id": None
                    }
                )
                return {"access_token": access_token, "token_type": "bearer"}

        # Check patient login
        patient = db.query(User).filter(User.username == form_data.username).first()
        if patient and patient.password == form_data.password:
            if user_type == 'caregiver':
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid account type. Please use patient login."
                )
            
            access_token = create_access_token(
                data={
                    "sub": patient.username,
                    "type": "patient",
                    "user_id": patient.id
                }
            )
            return {"access_token": access_token, "token_type": "bearer"}

        # Check caregiver login
        caregiver = db.query(Caregiver).filter(Caregiver.username == form_data.username).first()
        if caregiver and caregiver.password == form_data.password:
            if user_type == 'patient':
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid account type. Please use caregiver login."
                )
            
            token_data = {
                "sub": caregiver.username,
                "type": "caregiver",
                "user_id": caregiver.id,
                "assigned_user_id": caregiver.assigned_user_id
            }
            print(f"Creating caregiver token with data: {token_data}")
            access_token = create_access_token(data=token_data)
            
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "user_type": "caregiver"
            }

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        logger.exception("Error during login")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

async def get_current_user(token: str = Depends(oauth2_scheme)):
    payload = verify_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload

@router.get("/patient/{patient_id}/data")
async def get_patient_data(
    patient_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
    emergency_access: bool = False,
    data_type_id: int | None = None,
    expires_at: str | None = None,
    data_points: str | None = None
):
    try:
        # Get the user ID from the token
        user_id = current_user.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
            
        # Get the user from the database
        user = db.query(User).filter(User.id == patient_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Patient not found")
            
        # Get patient data service
        patient_service = get_patient_data_service(patient_id)
        
        # Get all data with requester info
        all_data = patient_service.get_all_data(
            requester_id=current_user.get("user_id"),
            is_self_access=(current_user.get("type") == "patient" and int(current_user.get("user_id")) == int(patient_id))
        )
        
        # Check if this is the patient accessing their own data
        is_self_access = (current_user.get("type") == "patient" and int(current_user.get("user_id")) == int(patient_id))
        
        # For patients accessing their own data, return everything
        if is_self_access:
            print(f"Self access detected for patient {patient_id}")
            return {
                "Patient Info": {
                    "id": user.id,
                    "name": user.name,
                    "age": user.age,
                    "dementia_stage": user.dementia_stage.stage_name if user.dementia_stage else "Unknown",
                },
                **all_data
            }
            
        # For caregivers, apply privacy filtering
        filtered_data = {
            "Patient Info": {
                "id": user.id,
                "name": user.name,
                "age": user.age,
                "dementia_stage": user.dementia_stage.stage_name if user.dementia_stage else "Unknown",
            }
        }
        
        # Apply privacy settings
        privacy_settings = db.query(PrivacySetting).filter(
            PrivacySetting.user_id == patient_id
        ).all()
        
        settings_dict = {
            setting.data_type_id: {
                "accessLevelId": setting.access_level_id,
                "specificDataFields": setting.specific_data_fields,
                "overrideType": setting.override_type
            } for setting in privacy_settings
        }
        
        data_mapping = {
            1: ("Health Data", all_data.get("Health Data", {})),
            2: ("Safety Data", all_data.get("Safety Data", {})),
            3: ("Routine Data", all_data.get("Routine Data", {})),
            4: ("Communication Data", all_data.get("Communication Data", {}))
        }
        
        # Debug logging for explicit access
        print(f"Checking explicit access. Current approved_explicit_access: {approved_explicit_access}")
        print(f"Current user ID: {current_user.get('user_id')}")
        print(f"Patient ID: {patient_id}")
        
        # Parse emergency access data points if provided
        emergency_data_points = []
        emergency_keywords = []
        if emergency_access and data_points:
            try:
                # Parse the JSON string into a list
                emergency_data_points = json.loads(data_points)
                print(f"Parsed emergency data points: {emergency_data_points}")
                
                # Extract keywords from each data point for more flexible matching
                for point in emergency_data_points:
                    words = point.lower().split()
                    emergency_keywords.extend(words)
                    # Also add normalized version
                    emergency_keywords.append(point.lower().replace(" ", "_"))
                
                # Remove duplicates
                emergency_keywords = list(set(emergency_keywords))
                print(f"Emergency keywords: {emergency_keywords}")
            except json.JSONDecodeError as e:
                print(f"Error parsing data_points JSON: {e}")
                emergency_data_points = []
        
        for type_id, (category, data) in data_mapping.items():
            setting = settings_dict.get(type_id)
            print(f"\nProcessing category: {category} (type_id: {type_id})")
            print(f"Privacy setting: {setting}")
            
            if setting:
                # Check for emergency access
                has_emergency_access = (
                    emergency_access and 
                    data_type_id == type_id and 
                    expires_at and 
                    datetime.fromisoformat(expires_at) > datetime.utcnow()
                )
                
                # Check for explicit access
                explicit_key = f"{patient_id}_{type_id}_{current_user.get('user_id')}"
                print(f"\nChecking explicit access for key: {explicit_key}")
                print(f"Current approved_explicit_access keys: {list(approved_explicit_access.keys())}")
                
                has_explicit_access = False
                if explicit_key in approved_explicit_access:
                    explicit_info = approved_explicit_access[explicit_key]
                    print(f"Found explicit access info: {explicit_info}")
                    expires_at_time = explicit_info["expires_at"]
                    print(f"Expires at time (raw): {expires_at_time}")
                    print(f"Expires at time type: {type(expires_at_time)}")
                    
                    # Convert to datetime if it's a string
                    if isinstance(expires_at_time, str):
                        expires_at_time = datetime.fromisoformat(expires_at_time)
                        print(f"Converted string to datetime: {expires_at_time}")
                    elif isinstance(expires_at_time, datetime):
                        print(f"Already datetime object: {expires_at_time}")
                    else:
                        print(f"Invalid expires_at format: {expires_at_time}")
                        expires_at_time = datetime.min
                    
                    current_time = datetime.utcnow()
                    print(f"Current time: {current_time}")
                    print(f"Access expired? {expires_at_time <= current_time}")
                        
                    if expires_at_time > current_time:
                        print(f"Explicit access is valid until {expires_at_time}")
                        has_explicit_access = True
                    else:
                        print(f"Explicit access has expired at {expires_at_time}")
                        del approved_explicit_access[explicit_key]
                else:
                    print("No explicit access found for this key")
                
                print(f"Final has_explicit_access value: {has_explicit_access}")
                
                # Initialize filtered data for this category
                filtered_data[category] = {}
                
                # Process each data point
                for key, value in data.items():
                    # Convert key to match emergency data points format
                    normalized_key = key.lower().replace(" ", "_")
                    print(f"Processing data point - Key: {key}, Normalized: {normalized_key}")
                    
                    # First check explicit access
                    if has_explicit_access:
                        filtered_data[category][key] = value
                        print(f"Showing {key} due to explicit access - Value: {value}")
                    # Then check emergency access
                    elif has_emergency_access and (
                        key in emergency_data_points or 
                        normalized_key in emergency_data_points or 
                        key.lower() in emergency_data_points or
                        # Also check if any keywords match
                        any(keyword in key.lower() for keyword in emergency_keywords) or
                        any(keyword in normalized_key for keyword in emergency_keywords)
                    ):
                        filtered_data[category][key] = value
                        print(f"Showing {key} due to emergency access - Value: {value}")
                    # Otherwise apply normal privacy rules
                    elif setting["accessLevelId"] == 2:  # Emergency Only
                        filtered_data[category][key] = "Hidden by patient"
                        print(f"Hiding {key} due to emergency only setting")
                    elif setting["accessLevelId"] == 4:  # Specific Data Only
                        if key in setting["specificDataFields"]:
                            filtered_data[category][key] = value
                            print(f"Showing {key} due to specific data access - Value: {value}")
                        else:
                            filtered_data[category][key] = "Hidden by patient"
                            print(f"Hiding {key} due to not in specific data fields")
                    elif setting["accessLevelId"] == 5:  # Explicit Approval Required
                        filtered_data[category][key] = "Hidden by patient"
                        print(f"Hiding {key} due to explicit approval required")
                    elif setting["accessLevelId"] == 3:  # Limited with Approval
                        if key in setting["specificDataFields"]:
                            filtered_data[category][key] = "Hidden by patient"
                            print(f"Hiding {key} due to Limited with Approval")
                        else:
                            filtered_data[category][key] = value
                            print(f"Showing {key} due to not being restricted - Value: {value}")
                    else:  # Full access or other levels
                        filtered_data[category][key] = value
                        print(f"Showing {key} due to full access - Value: {value}")
                
                print(f"\nFinal filtered data for {category}:")
                print(filtered_data[category])
                
                # Restriction message only if no access is granted
                if not has_explicit_access and not has_emergency_access:
                    if setting["accessLevelId"] == 2:  # Emergency Only
                        filtered_data[category]["__restrictionMessage"] = "This data is currently restricted. Use the \"Emergency Access\" button at the bottom right of the page if there is a genuine emergency."
                        filtered_data[category]["__restrictionType"] = "emergency"
                        filtered_data[category]["__dataTypeId"] = type_id
                    elif setting["accessLevelId"] == 3:  # Limited with Approval
                        filtered_data[category]["__restrictionMessage"] = "Some data in this category requires approval. Please submit a request to view."
                        filtered_data[category]["__restrictionType"] = "limited_approval"
                        filtered_data[category]["__dataTypeId"] = type_id
                    elif setting["accessLevelId"] == 5:  # Explicit Approval Required
                        filtered_data[category]["__restrictionMessage"] = "This data category requires explicit approval. Please submit a request to view."
                        filtered_data[category]["__restrictionType"] = "explicit"
                        filtered_data[category]["__dataTypeId"] = type_id
                
                print(f"Final data structure for {category} including restriction messages:")
                print(filtered_data[category])
            else:
                # If no privacy settings, include all data
                filtered_data[category] = data.copy()
                
        return filtered_data
        
    except Exception as e:
        print(f"Error in get_patient_data: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load patient data: {str(e)}")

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