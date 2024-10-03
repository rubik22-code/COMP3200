export interface PatientData {
  [category: string]: {
    [key: string]: string;
  };
}

export interface Caregiver {
  id: number;
  name: string;
  username: string;
  type: string;
  assigned_user_id: number;
  assigned_user_name: string;
  assigned_user_age: number;
  assigned_user_stage: string;
}

export interface Patient {
  id: number;
  name: string;
  username: string;
  age: number;
  dementia_stage: string;
  relationship?: string;
  lastCheckIn?: string;
  lastPrivacyUpdate?: string;
  healthData?: {
    'Heart Rate': string;
    'Breathing Rate': string;
    'Medication Status': string;
  };
  routineData?: {
    'Last Meal': string;
    'Sleep Duration': string;
    'Daily Steps': string;
  };
  privacySettings?: {
    healthData: string;
    locationData: string;
    communicationData: string;
  };
}

export interface PrivacySettings {
  healthData: AccessLevel;
  locationData: AccessLevel;
  communicationData: AccessLevel;
  lastUpdated: string;
}

export enum AccessLevel {
  FULL = 'FULL',
  EMERGENCY_ONLY = 'EMERGENCY_ONLY',
  WITH_NOTIFICATION = 'WITH_NOTIFICATION',
  NEVER = 'NEVER'
} 