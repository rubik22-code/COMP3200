# In-memory state storage - in production, these would be in a database
active_emergency_access = {}

# Format: patientId_dataTypeId_caregiverId -> access info
approved_explicit_access = {}

# Stores settings awaiting patient approval
pending_dementia_stage_settings = {} 