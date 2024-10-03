interface DataTypeSetting {
  dataTypeId: number;
  accessLevelId: number;
  overrideType: string;
  specificDataFields?: string[];
}

export interface PrivacyPreference {
  dataTypeSettings: {
    [key: string]: DataTypeSetting;
  };
  frequency: string;
  timeOfDay: string;
  dayOfWeek: string;
}

export interface DementiaStageSettings {
  [stageId: string]: {
    stageId: number;
    allowedAccessOptions: number[];
    allowedOverrideOptions: string[];
    requiresApproval: boolean;
  };
}

export const getPrivacyPreferences = async (userId: number): Promise<PrivacyPreference> => {
  const token = localStorage.getItem('token');
  
  if (!token) {
    throw new Error('No authentication token found');
  }

  const response = await fetch(`/api/users/${userId}/privacy-settings`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch privacy preferences');
  }

  return response.json();
};

export const savePrivacyPreferences = async (userId: number, preferences: PrivacyPreference): Promise<void> => {
  const token = localStorage.getItem('token');
  
  if (!token) {
    throw new Error('No authentication token found');
  }

  const response = await fetch(`/api/users/${userId}/privacy-settings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(preferences),
  });
  
  if (!response.ok) {
    throw new Error('Failed to save privacy preferences');
  }
  
  return response.json();
};

export const getDementiaStageSettings = async (patientId: number): Promise<DementiaStageSettings> => {
  const token = localStorage.getItem('token');
  
  if (!token) {
    throw new Error('No authentication token found');
  }

  const response = await fetch(`/api/patients/${patientId}/dementia-stage-settings`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch dementia stage settings');
  }

  const data = await response.json();
  return data.settings || {};
}; 