from faker import Faker
from datetime import datetime, timedelta
import random
from sqlalchemy.orm import Session
from sqlalchemy import text
from passlib.context import CryptContext
from ..models import (
    User, Caregiver, DementiaStage, Relationship,
    DataType, AccessLevel, PrivacySetting, AccessLog,
    NotificationFrequency, NotificationMethod, OverrideType,
    Notification, ApprovalRequest, ApprovalStatus, EmergencyAccess
)
from ..utils.db import SessionLocal, engine
from ..models.base import Base

# Add default dementia stage settings
DEFAULT_DEMENTIA_STAGE_SETTINGS = {
    1: {  # Mild
        "stageId": 1,
        "allowedAccessOptions": [1, 2, 3, 4, 5],  # All options
        "allowedOverrideOptions": ["emergency_only", "prior_approval", "never", "whenever_necessary", "after_notification"],  # All options
        "requiresApproval": True
    },
    2: {  # Early
        "stageId": 2,
        "allowedAccessOptions": [1, 2, 3, 4, 5],  # All options
        "allowedOverrideOptions": ["emergency_only", "prior_approval", "never", "whenever_necessary", "after_notification"],  # All options
        "requiresApproval": True
    },
    3: {  # Moderate
        "stageId": 3,
        "allowedAccessOptions": [1, 2, 3, 4],  # No explicit approval
        "allowedOverrideOptions": ["emergency_only", "prior_approval", "whenever_necessary", "after_notification"],  # No never
        "requiresApproval": True
    },
    4: {  # Moderate-Late
        "stageId": 4,
        "allowedAccessOptions": [1, 2, 3],  # Only full, emergency, limited
        "allowedOverrideOptions": ["emergency_only", "whenever_necessary"],  # Limited options
        "requiresApproval": False
    },
    5: {  # Late
        "stageId": 5,
        "allowedAccessOptions": [1, 2],  # Only full access and emergency
        "allowedOverrideOptions": ["emergency_only", "whenever_necessary"],  # Limited options
        "requiresApproval": False
    }
}

fake = Faker()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def create_username(name):
    # Convert "John Doe" to "john.doe"
    return name.lower().replace(" ", ".")

def seed_database():
    db = SessionLocal()
    
    # Drop and recreate all tables
    # Use raw SQL to drop all tables with CASCADE option
    db.execute(text("DROP SCHEMA public CASCADE"))
    db.execute(text("CREATE SCHEMA public"))
    db.commit()
    
    # Create all tables
    Base.metadata.create_all(bind=engine)
    
    try:
        # First, ensure all the enum values are in the database
        # This ensures the PostgreSQL OverrideType enum contains all the expected values
        db.execute(text("""
            DO $$
            BEGIN
                -- Check if enum type exists and create if not
                IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'overridetype') THEN
                    CREATE TYPE overridetype AS ENUM (
                        'emergency_only', 'with_notification', 'prior_approval', 
                        'caregiver_discretion', 'never', 'whenever_necessary', 'after_notification'
                    );
                ELSE
                    -- If enum exists, try to add new values if they don't already exist
                    BEGIN
                        ALTER TYPE overridetype ADD VALUE IF NOT EXISTS 'whenever_necessary';
                        EXCEPTION WHEN duplicate_object THEN NULL;
                    END;
                    BEGIN
                        ALTER TYPE overridetype ADD VALUE IF NOT EXISTS 'after_notification';
                        EXCEPTION WHEN duplicate_object THEN NULL;
                    END;
                END IF;
            END;
            $$;
        """))
        db.commit()
        
        # Add access levels first
        access_levels = [
            AccessLevel(
                access_level_name="Full Access",
                description="Unrestricted access at all times to ensure safety and well-being"
            ),
            AccessLevel(
                access_level_name="Emergency Only",
                description="Access only during urgent or life-threatening situations"
            ),
            AccessLevel(
                access_level_name="Limited with Approval",
                description="Restricted access requiring patient approval for sensitive information"
            ),
            AccessLevel(
                access_level_name="Specific Data Only",
                description="Access limited to specific types of data only"
            ),
            AccessLevel(
                access_level_name="Explicit Approval Required",
                description="No access without explicit patient consent"
            )
        ]
        for level in access_levels:
            db.add(level)
        db.commit()

        # Add data types
        data_types = [
            DataType(
                type_name="Health Data",
                description="Heart rate, breathing rate, medication reminders"
            ),
            DataType(
                type_name="Safety Data", 
                description="Video feeds, smart lock logs, motion sensor activity"
            ),
            DataType(
                type_name="Routine Data",
                description="Sleep patterns, meal timings"
            ),
            DataType(
                type_name="Communication Data",
                description="Phone calls, messages, social media activity"
            )
        ]
        for data_type in data_types:
            db.add(data_type)
        db.commit()

        # Add dementia stages
        stages = [
            DementiaStage(stage_name="Mild", description="Very mild cognitive impairment"),
            DementiaStage(stage_name="Early", description="Mild cognitive impairment"),
            DementiaStage(stage_name="Moderate", description="Moderate cognitive impairment"),
            DementiaStage(stage_name="Moderate-Late", description="Moderate-late cognitive impairment"),
            DementiaStage(stage_name="Late", description="Late cognitive impairment")
        ]
        for stage in stages:
            db.add(stage)
        db.commit()

        # Get stage IDs after commit
        stage_ids = [stage.id for stage in db.query(DementiaStage).all()]

        # Add relationships
        relationships = [
            Relationship(relationship_name="Spouse", description="Married partner"),
            Relationship(relationship_name="Child", description="Son/Daughter"),
            Relationship(relationship_name="Sibling", description="Brother/Sister"),
            Relationship(relationship_name="Nurse", description="Caregiver assigned by the hospital"),
            Relationship(relationship_name="Doctor", description="Doctor assigned by the hospital"),
            Relationship(relationship_name="Friend", description="Friend"),
            Relationship(relationship_name="Neighbour", description="Neighbour")
        ]
        for rel in relationships:
            db.add(rel)
        db.commit()

        # Get relationship IDs after commit
        relationship_ids = [rel.id for rel in db.query(Relationship).all()]

        # Create users with login credentials
        users = []
        for i in range(5):
            name = fake.name()
            username = create_username(name)
            user = User(
                name=name,
                username=username,
                password=username,
                age=random.randint(60, 90),
                dementia_stage_id=random.choice(stage_ids),
                relationship_id=random.choice(relationship_ids)
            )
            users.append(user)
            db.add(user)
        db.commit()

        # Add caregivers with valid user assignments
        caregiver_types = ["Doctor", "Nurse", "Family", "Friend", "Neighbour"]
        caregivers = []
        
        for user in users:
            for _ in range(random.randint(1, 3)):
                name = fake.name()
                username = create_username(name)
                caregiver = Caregiver(
                    name=name,
                    username=username,
                    password=username,
                    type=random.choice(caregiver_types),
                    assigned_user_id=user.id
                )
                caregivers.append(caregiver)
                db.add(caregiver)
        db.commit()

        # Add initial privacy settings for each user
        for user in users:
            for data_type_id in range(1, 5):
                # Set default access level and override type
                access_level_id = 2  # Default to Emergency Only for all data types
                override_type = OverrideType.EMERGENCY_ONLY  # Default to EMERGENCY_ONLY for all
                
                privacy_setting = PrivacySetting(
                    user_id=user.id,
                    data_type_id=data_type_id,
                    access_level_id=access_level_id,
                    override_type=override_type,
                    frequency='immediate',
                    time_of_day='09:00',  # Added default time of day
                    override_option=True,
                    requires_approval=False,
                    approval_status='pending',
                    specific_data_fields=[],
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                db.add(privacy_setting)
        db.commit()

        print("\nDatabase seeded successfully!")
        print("Created users:", [user.name for user in users])
        print("Created caregivers with usernames as passwords")

    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()