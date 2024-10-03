from datetime import datetime
import random
from ..models import User, DementiaStage, PrivacySetting

# Global cache to store patient data across requests
PATIENT_DATA_CACHE = {}

class PatientDataService:
    def __init__(self, patient_id: int):
        self.patient_id = patient_id
        
    def _generate_new_data(self):
        return {
            'Health Data': {
                "heart_rate": f"{random.randint(60,100)} bpm",
                "breathing_rate": f"{random.randint(12,20)} breaths/min",
                "medication": "Next dose due in 2 hours"
            },
            'Safety Data': {
                "smart_lock": "Locked",
                "motion_sensors": "Active",
                "camera": datetime.now().strftime("%H:%M")
            },
            'Routine Data': {
                "sleep": "12:30 PM",
                "meals": f"{random.randint(6,9)} hours",
                "activity": f"{random.randint(2000,6000)}"
            },
            'Communication Data': {
                "calls": random.randint(0,3),
                "messages": random.randint(0,5),
                "social": "2 hours ago"
            }
        }

    def _get_cached_data(self):
        global PATIENT_DATA_CACHE
        current_time = datetime.now()
        
        if self.patient_id not in PATIENT_DATA_CACHE:
            data = self._generate_new_data()
            PATIENT_DATA_CACHE[self.patient_id] = {
                'data': data,
                'timestamp': current_time
            }
            return data
            
        cache_entry = PATIENT_DATA_CACHE[self.patient_id]
        elapsed = (current_time - cache_entry['timestamp']).total_seconds()
        
        if elapsed > 300:  # 30 seconds
            data = self._generate_new_data()
            PATIENT_DATA_CACHE[self.patient_id] = {
                'data': data,
                'timestamp': current_time
            }
            return data
            
        return cache_entry['data']

    def get_health_data(self):
        return self._get_cached_data()['Health Data']

    def get_safety_data(self):
        return self._get_cached_data()['Safety Data']

    def get_routine_data(self):
        return self._get_cached_data()['Routine Data']

    def get_communication_data(self):
        return self._get_cached_data()['Communication Data']
        
    def get_all_data(self, requester_id=None, is_self_access=False):
        """
        Get all patient data, with privacy filtering if needed
        
        Args:
            requester_id: ID of the user requesting the data
            is_self_access: Whether this is the patient accessing their own data
        """
        # Get the cached data
        data = self._get_cached_data()
        
        # If it's the patient accessing their own data, return everything
        if is_self_access or requester_id == self.patient_id:
            return data
        
        # Otherwise, apply privacy filtering (this would be done at the route level)
        return data

_patient_data_services = {}

def get_patient_data_service(patient_id: int) -> PatientDataService:
    if patient_id not in _patient_data_services:
        _patient_data_services[patient_id] = PatientDataService(patient_id)
    return _patient_data_services[patient_id] 