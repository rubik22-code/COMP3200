import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaExclamationTriangle, FaBell, FaSignOutAlt, FaCog } from 'react-icons/fa';
import { EmergencyAccessModal, EmergencyAccessRequest } from './EmergencyAccessModal';
import { toast } from 'react-hot-toast';
import { NotificationCenter } from '../common/Notification';
import { DementiaStageSettingsModal } from './DementiaStageSettingsModal';
import { DATA_CATEGORIES, getCategoryNameMapping } from '../../constants/dataCategories';

interface Patient {
  id: number;
  name: string;
  age: number;
  dementia_stage: string;
  relationship?: string;
  healthData?: {
    'Heart Rate'?: string;
    'Blood Pressure'?: string;
    'Medication Status'?: string;
  };
  privacySettings?: any;
  privacySettingsEnabled?: boolean;
}

interface PatientDataCategory {
  [key: string]: string | number | null | any; // 'any' to allow for nested objects and special fields
}

interface DataTypeSetting {
  dataTypeId: number;
  accessLevelId: number;
  overrideType: string;
  specificDataFields?: string[];
}

interface PrivacySettings {
  dataTypeSettings: {
    [key: string]: DataTypeSetting;
  };
  frequency?: string;
  timeOfDay?: string;
  dayOfWeek?: string;
}

interface PatientData {
  "Health Data"?: PatientDataCategory;
  "Safety Data"?: PatientDataCategory;
  "Routine Data"?: PatientDataCategory;
  "Communication Data"?: PatientDataCategory;
  "Patient Info"?: {
    id: number;
    name: string;
    age: number;
    dementia_stage: string;
    [key: string]: string | number;
  };
  privacySettings?: PrivacySettings;
  privacySettingsEnabled?: boolean;
  [key: string]: any; // 'any' to allow for various data categories and fields
}

interface TimelineItemProps {
  time: string;
  event: string;
  category: 'health' | 'safety' | 'routine' | string;
}

interface StatusCardProps {
  title: string;
  value: string | number;
  status: 'normal' | 'warning' | 'alert' | 'info' | string;
}

export const CaregiverDashboard = () => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [patientData, setPatientData] = useState<PatientData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [caregiverName, setCaregiverName] = useState<string>('');
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [showPrivacyOverrideModal, setShowPrivacyOverrideModal] = useState(false);
  const [showDementiaStageSettingsModal, setShowDementiaStageSettingsModal] = useState(false);
  const [privacySettingsEnabled, setPrivacySettingsEnabled] = useState<boolean>(false);
  const [emergencyAccessData, setEmergencyAccessData] = useState<{
    accessGranted: boolean;
    dataTypeId: number | null;
    expiresAt: string | null;
    dataPoints: string[];
    isPrivacyOverride?: boolean;
    patientId?: number | null;
  }>(() => {
    // Initialize from localStorage if available
    const storedData = localStorage.getItem(`emergencyAccessData_${selectedPatient?.id}`);
    if (storedData) {
      const parsedData = JSON.parse(storedData);
      // Only return stored data if it hasn't expired
      if (parsedData.expiresAt && new Date(parsedData.expiresAt) > new Date()) {
        return {
          ...parsedData,
          patientId: selectedPatient?.id // Include patient ID
        };
      }
    }
    // Default state if no valid stored data
    return {
      accessGranted: false,
      dataTypeId: null,
      expiresAt: null,
      dataPoints: [],
      isPrivacyOverride: false,
      patientId: null
    };
  });
  const [privacyOverrideTimeRemaining, setPrivacyOverrideTimeRemaining] = useState<{minutes: number, seconds: number} | null>(null);

  useEffect(() => {
    
    // Function to fetch patients list
    const fetchPatientsData = async () => {
      try {
        setLoading(true);
        
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/caregiver_login');
          return;
        }
        
        const response = await fetch('/api/patients/assigned', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (!response.ok) {
          if (response.status === 401) {
            localStorage.removeItem('token');
            navigate('/caregiver_login');
            return;
          }
          
          throw new Error('Failed to fetch patients list');
        }
        
        const data = await response.json();
        setPatients(data.patients || []);
        setError(null);
        
        // If we have patients and no selection, select the first one
        if (data.patients && data.patients.length > 0 && !selectedPatient) {
          const firstPatient = data.patients[0];
          setSelectedPatient(firstPatient);
          fetchPatientData(firstPatient.id);
          // Store selected patient info
          localStorage.setItem('currentPatientId', firstPatient.id.toString());
          sessionStorage.setItem('selectedPatient', JSON.stringify(firstPatient));
        }
      } catch (error) {
        console.error('Error fetching patients:', error);
        setError('Failed to load patients list. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    // Fetch caregiver information when component mounts
    const fetchCaregiverInfo = async () => {
      try {
        const token = localStorage.getItem('token');
        
        if (!token) {
          navigate('/caregiver_login');
          return;
        }
        
        // Extract user_id from token and store it in localStorage
        try {
          const tokenData = JSON.parse(atob(token.split('.')[1]));
          if (tokenData && tokenData.user_id) {
            localStorage.setItem('user_id', tokenData.user_id.toString());
            console.log('Stored user_id in localStorage:', tokenData.user_id);
          }
        } catch (e) {
          console.error('Error parsing token:', e);
        }

        const response = await fetch('/api/caregiver/profile', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (!response.ok) {
          if (response.status === 401) {
            localStorage.removeItem('token');
            navigate('/caregiver_login');
            return;
          }
          throw new Error('Failed to fetch caregiver info');
        }
        
        const data = await response.json();
        setCaregiverName(data.name || 'Caregiver');
        
        // After getting caregiver info, fetch patients list
        await fetchPatientsData();
      } catch (error) {
        console.error('Error fetching caregiver info:', error);
        setError('Failed to load caregiver information');
      }
    };
    
    // Initiate the information loading sequence
    fetchCaregiverInfo();
  }, [navigate, selectedPatient]);

  useEffect(() => {
    if (selectedPatient) {
      // Get privacy settings from the patient object if available
      if (selectedPatient.privacySettings) {
        fetchPatientDataWithExistingSettings(selectedPatient.id, selectedPatient.privacySettings);
      } else {
        fetchPatientData(selectedPatient.id);
      }
    }
  }, [selectedPatient]);

  // Initialize state from localStorage
  useEffect(() => {
    if (selectedPatient) {
      // Check for regular emergency access
      const regularEmergencyKey = `emergency_data_access_${selectedPatient.id}`;
      const emergencyData = localStorage.getItem(regularEmergencyKey);
      
      if (emergencyData) {
        try {
          const parsedData = JSON.parse(emergencyData);
          // Only use stored data if it hasn't expired
          if (parsedData.expiresAt && new Date(parsedData.expiresAt) > new Date()) {
            setEmergencyAccessData(parsedData);
            
            // After setting emergency access data, immediately trigger a data fetch
            // to ensure the data is shown correctly with the emergency access permissions
            fetchPatientData(selectedPatient.id);
          } else {
            // Clear expired data
            localStorage.removeItem(regularEmergencyKey);
          }
        } catch (e) {
          console.error("Error parsing emergency access data:", e);
        }
      }
      
      // Check for privacy override separately
      const privacyOverrideKey = `privacy_override_${selectedPatient.id}_${localStorage.getItem('user_id')}`;
      const privacyOverrideData = localStorage.getItem(privacyOverrideKey);
      
      if (privacyOverrideData) {
        try {
          const parsedData = JSON.parse(privacyOverrideData);
          const expiresAt = new Date(parsedData.expires_at);
          const now = new Date();
          
          // Enable privacy settings if override is active and not expired
          if (expiresAt.getTime() > now.getTime() && parsedData.is_privacy_override) {
            setPrivacySettingsEnabled(true);
          } else {
            // Remove expired data
            localStorage.removeItem(privacyOverrideKey);
          }
        } catch (e) {
          console.error("Error parsing privacy override data:", e);
        }
      }
    }
  }, [selectedPatient]);

  // Add an effect to handle emergency access expiration
  useEffect(() => {
    // Function to handle when emergency access expires
    const handleEmergencyAccessExpired = () => {
      console.log("Emergency access expired event received");
      
      if (selectedPatient) {
        const regularEmergencyKey = `emergency_data_access_${selectedPatient.id}`;
        
        // Clear the localStorage data for emergency access
        localStorage.removeItem(regularEmergencyKey);
        
        // Reset emergency access data in state
        const expiredData = {
          accessGranted: false,
          dataTypeId: null,
          expiresAt: null,
          dataPoints: [],
          isPrivacyOverride: false,
          patientId: null
        };
        setEmergencyAccessData(expiredData);
        
        // Show notification that emergency access has expired
        toast('Emergency access has expired');
        
        // Refresh patient data to reflect the expired access
        fetchPatientData(selectedPatient.id);
      }
    };
    
    // Add event listener for emergency access expiration
    window.addEventListener('emergency-access-expired', handleEmergencyAccessExpired);
    
    // Cleanup function to remove event listener
    return () => {
      window.removeEventListener('emergency-access-expired', handleEmergencyAccessExpired);
    };
  }, [selectedPatient]);

  // Function to filter data based on privacy settings
  const filterDataByPrivacySettings = (
    data: PatientData, 
    privacySettings: any,
    currentEmergencyAccess: {
      accessGranted: boolean;
      dataTypeId: number | null;
      expiresAt: string | null;
      dataPoints: string[];
      isPrivacyOverride?: boolean;
    }
  ) => {
    if (!data || !privacySettings) return data;

    // If privacy override is enabled, return the unfiltered data
    if (privacySettingsEnabled) {
      return data;
    }

    const filteredData = { ...data } as Record<string, Record<string, any>>;
    
    // Map internal dataTypeId to all possible category display names
    const dataTypeCategories: { [key: string]: string[] } = {
      '1': ['Health Data', 'Health Status', 'Health Information'],
      '2': ['Safety Data', 'Safety Status'],
      '3': ['Routine Data', 'Daily Activities', 'Daily Routine'],
      '4': ['Communication Data', 'Recent Communication', 'Communication']
    };
    
    // Convert category display names to dataTypeId
    const categoryToDataTypeId: { [key: string]: string } = {};
    Object.entries(dataTypeCategories).forEach(([dataTypeId, categories]) => {
      categories.forEach(category => {
        categoryToDataTypeId[category] = dataTypeId;
      });
    });
    
    // Check for active emergency access and check if it's valid
    const hasValidEmergencyAccess = 
      currentEmergencyAccess.accessGranted &&
      currentEmergencyAccess.dataTypeId !== null &&
      currentEmergencyAccess.expiresAt &&
      new Date(currentEmergencyAccess.expiresAt) > new Date() &&
      !currentEmergencyAccess.isPrivacyOverride; // Emergency access should not be a privacy override
    
    // Debug emergency access information
    if (hasValidEmergencyAccess) {
      console.log(`DEBUG: Emergency access is valid for data type ID ${currentEmergencyAccess.dataTypeId}`);
      console.log(`DEBUG: Requested data points: ${currentEmergencyAccess.dataPoints.join(', ')}`);
    }
    
    // Create a lookup of emergency data points by their exact display names
    const emergencyDataPoints = new Set<string>();
    if (hasValidEmergencyAccess && currentEmergencyAccess.dataPoints) {
      currentEmergencyAccess.dataPoints.forEach(dp => {
        emergencyDataPoints.add(dp);
        // Also add lowercase version for case-insensitive matching
        emergencyDataPoints.add(dp.toLowerCase());
      });
      
      // Special handling for known problematic data points
      if (emergencyDataPoints.has('Heart Rate') || emergencyDataPoints.has('heart rate')) {
        console.log('DEBUG: Emergency access requested for Heart Rate');
        
        // Make sure we don't include Breathing Rate
        emergencyDataPoints.delete('Breathing Rate');
        emergencyDataPoints.delete('breathing rate');
      }
      
      if (emergencyDataPoints.has('Daily Steps') || emergencyDataPoints.has('daily steps')) {
        console.log('DEBUG: Emergency access requested for Daily Steps');
        
        // Add all variations of Daily Steps
        emergencyDataPoints.add('Daily Steps');
        emergencyDataPoints.add('daily steps');
        emergencyDataPoints.add('activity');
        emergencyDataPoints.add('steps');
      }
      
      console.log('DEBUG: Final emergency data points set:', [...emergencyDataPoints]);
    }
    
    // Process each data type based on privacy settings
    Object.entries(privacySettings.dataTypeSettings || {}).forEach(([dataTypeId, settings]: [string, any]) => {
      // Get all possible category names for this dataTypeId
      const possibleCategories = dataTypeCategories[dataTypeId] || [];
      
      // Check if this data type has emergency access
      const dataTypeHasEmergencyAccess = 
        hasValidEmergencyAccess && 
        currentEmergencyAccess.dataTypeId === parseInt(dataTypeId);
      
      // Process each possible category
      possibleCategories.forEach(category => {
        if (!data[category]) {
          return;
        }
        
        // Initialize filtered category data
        filteredData[category] = {};
        const currentData = data[category] || {};
        
        // Check for explicit access (already visible data)
        const hasExplicitAccess = Object.entries(currentData).some(([key, value]) => 
          !key.startsWith('__') && 
          typeof value === 'string' && 
          value !== 'Hidden by patient'
        );

        // Process each data point
        Object.entries(currentData).forEach(([key, value]) => {
          if (key.startsWith('__')) {
            // Keep metadata properties
            filteredData[category][key] = value;
            return;
          }

          // Special handling for problem data points
          const standardKey = key.toLowerCase().replace(/ /g, '_');
          
          // Debug for Health Data and Daily Steps
          let isSpecialCase = false;
          
          if (standardKey === 'heart_rate' || standardKey === 'breathing_rate') {
            console.log(`DEBUG: Processing health data point: ${key} (${standardKey})`);
            isSpecialCase = true;
          }
          
          if (standardKey === 'daily_steps' || standardKey === 'activity' || standardKey === 'steps') {
            console.log(`DEBUG: Processing activity data point: ${key} (${standardKey})`);
            isSpecialCase = true;
          }
          
          // Get the standardized display name for this data point
          const displayName = formatDataName(key);
          
          // Check if this specific data point has emergency access with exact matching
          let dataPointHasEmergencyAccess = 
            dataTypeHasEmergencyAccess && 
            (emergencyDataPoints.has(displayName) || emergencyDataPoints.has(displayName.toLowerCase()) ||
             emergencyDataPoints.has(standardKey));
          
          // Special handling for the specific problematic data points
          if (isSpecialCase && dataTypeHasEmergencyAccess) {
            if (standardKey === 'heart_rate') {
              // For Heart Rate, only allow if Heart Rate is specifically requested
              dataPointHasEmergencyAccess = emergencyDataPoints.has('Heart Rate') || 
                                           emergencyDataPoints.has('heart rate');
                                           
              console.log(`DEBUG: Heart Rate emergency access: ${dataPointHasEmergencyAccess}`);
            } 
            else if (standardKey === 'breathing_rate') {
              // For Breathing Rate, only allow if Breathing Rate is specifically requested
              dataPointHasEmergencyAccess = emergencyDataPoints.has('Breathing Rate') || 
                                           emergencyDataPoints.has('breathing rate');
                                           
              console.log(`DEBUG: Breathing Rate emergency access: ${dataPointHasEmergencyAccess}`);
            }
            else if (standardKey === 'daily_steps' || standardKey === 'activity' || standardKey === 'steps') {
              // For Daily Steps/activity, allow if any of its variations are requested
              dataPointHasEmergencyAccess = emergencyDataPoints.has('Daily Steps') || 
                                           emergencyDataPoints.has('daily steps') ||
                                           emergencyDataPoints.has('activity') ||
                                           emergencyDataPoints.has('steps');
                                           
              console.log(`DEBUG: Daily Steps emergency access: ${dataPointHasEmergencyAccess}`);
            }
          }
          
          // Use the raw data value if we have emergency access to this specific point
          // or explicit access to the category
          const rawValue = data[category]?.[key];
          
          if (dataPointHasEmergencyAccess) {
            // Specific emergency access for this data point
            filteredData[category][key] = rawValue;
            
            if (isSpecialCase) {
              console.log(`DEBUG: Showing ${key} due to emergency access`);
            }
          } else if (hasExplicitAccess) {
            // Explicit access via privacy settings
            filteredData[category][key] = rawValue;
          } else if (settings.accessLevelId === 3) {
            // Limited with Approval
            const specificFields = settings.specificDataFields || [];
            if (specificFields.includes(key.toLowerCase().replace(/ /g, '_')) || specificFields.includes(key)) {
              // This data point requires approval (therefore becomes hidden)
              filteredData[category][key] = "Hidden by patient";
            } else {
              // This data point is visible without approval
              filteredData[category][key] = rawValue;
            }
          } else if (settings.accessLevelId === 4) {
            // Specific Data Only
            const specificFields = settings.specificDataFields || [];
            if (specificFields.includes(key.toLowerCase().replace(/ /g, '_')) || specificFields.includes(key)) {
              // This data point is allowed
              filteredData[category][key] = rawValue;
            } else {
              // This data point is not allowed
              filteredData[category][key] = "Hidden by patient";
            }
          } else if (settings.accessLevelId === 5) {
            // Explicit Approval Required
            filteredData[category][key] = "Hidden by patient";
          } else if (settings.accessLevelId === 2) {
            // Emergency Only - Show data if we have emergency access for this data point
            filteredData[category][key] = dataPointHasEmergencyAccess ? rawValue : "Hidden by patient";
            
            if (isSpecialCase && dataPointHasEmergencyAccess) {
              console.log(`DEBUG: Emergency-only data shown for ${key}`);
            } else if (isSpecialCase) {
              console.log(`DEBUG: Emergency-only data hidden for ${key}`);
            }
          } else {
            // Full access
            filteredData[category][key] = rawValue;
          }
        });

        // Add restriction message only if no access is granted (either emergency or explicit)
        if (!dataTypeHasEmergencyAccess && !hasExplicitAccess) {
          if (settings.accessLevelId === 2) {
            filteredData[category].__restrictionMessage = "This data is currently restricted. Use the \"Emergency Access\" button at the bottom right of the page if there is a genuine emergency.";
            filteredData[category].__restrictionType = "emergency";
            filteredData[category].__dataTypeId = parseInt(dataTypeId);
          } else if (settings.accessLevelId === 3) {
            filteredData[category].__restrictionMessage = "Some data in this category requires approval. Please submit a request to view.";
            filteredData[category].__restrictionType = "limited_approval";
            filteredData[category].__dataTypeId = parseInt(dataTypeId);
          } else if (settings.accessLevelId === 5) {
            filteredData[category].__restrictionMessage = "This data category requires explicit approval. Please submit a request to view.";
            filteredData[category].__restrictionType = "explicit";
            filteredData[category].__dataTypeId = parseInt(dataTypeId);
          }
        }
      });
    });

    return filteredData;
  };

  // Add this function to normalize category names between API responses and UI display
  const normalizeDataCategories = (data: PatientData): PatientData => {
    const result: PatientData = { ...data };
    
    // Add debug logging for initial state
    console.log("Before normalization, data keys:", Object.keys(data));
    
    // Map API data categories to normalized UI categories
    const categoryMappings: Record<string, string> = {
      "Health Data": "Health Data",
      "Health Status": "Health Data",
      "Health Information": "Health Data",
      
      "Safety Data": "Safety Data",
      "Safety Status": "Safety Data",
      
      "Routine Data": "Routine Data",
      "Daily Activities": "Routine Data",
      "Daily Routine": "Routine Data",
      
      "Communication Data": "Communication Data",
      "Recent Communication": "Communication Data",
      "Communication": "Communication Data"
    };
    
    // Process and normalize all possible variations of category names
    Object.keys(data).forEach(categoryName => {
      // Skip non-category properties like privacySettings
      if (
        categoryName === 'privacySettings' || 
        categoryName === 'privacySettingsEnabled' ||
        categoryName === 'Patient Info'
      ) {
        return;
      }
      
      // Ensure all standard categories exist in result with at least empty objects
      if (!result["Health Data"]) result["Health Data"] = {};
      if (!result["Safety Data"]) result["Safety Data"] = {};
      if (!result["Routine Data"]) result["Routine Data"] = {};
      if (!result["Communication Data"]) result["Communication Data"] = {};
      
      if (categoryName in categoryMappings && categoryMappings[categoryName] !== categoryName) {
        // If this is an alternate name, normalize it
        const normalizedName = categoryMappings[categoryName];
        
        // Get the current category data, ensuring it's treated as PatientDataCategory
        const categoryData = data[categoryName] as PatientDataCategory;
        
        // Only copy if the normalized category doesn't already exist
        if (!result[normalizedName]) {
          result[normalizedName] = { ...categoryData };
          
          // Keep both versions during development, will clean up later
          console.log(`Normalized category ${categoryName} to ${normalizedName}`);
        } else {
          // Merge data if both exist
          const existingData = result[normalizedName] as PatientDataCategory;
          result[normalizedName] = {
            ...existingData,
            ...categoryData
          };
          console.log(`Merged category ${categoryName} into ${normalizedName}`);
        }
      }
    });
    
    // Add debug logging for the result
    console.log("After normalization, data keys:", Object.keys(result));
    
    return result;
  };

  const fetchPatientData = async (patientId: number) => {
    try {
      setLoading(true);
      
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('user_id');
      if (!token) {
        navigate('/caregiver_login');
        return;
      }

      // Check for regular emergency access data
      let hasValidEmergencyAccess = false;
      let currentEmergencyAccessData = null;
      
      const regularEmergencyKey = `emergency_data_access_${patientId}`;
      const emergencyData = localStorage.getItem(regularEmergencyKey);
      
      if (emergencyData) {
        try {
          const parsedData = JSON.parse(emergencyData);
          if (parsedData.expiresAt) {
            const expiresAt = new Date(parsedData.expiresAt);
            const now = new Date();
            if (expiresAt.getTime() > now.getTime()) {
              hasValidEmergencyAccess = true;
              // Add patientId to emergency access data if not already present
              currentEmergencyAccessData = {
                ...parsedData,
                patientId: patientId // Make sure patientId is set
              };
              console.log("Valid emergency access found:", currentEmergencyAccessData);
            } else {
              console.log("Emergency access has expired");
              // Clear expired emergency access data
              localStorage.removeItem(regularEmergencyKey);
              toast('Emergency access has expired');
            }
          }
        } catch (error) {
          console.error("Error parsing emergency access data:", error);
        }
      }
      
      // Check for privacy override separately
      let privacyOverrideEnabled = false;
      if (userId) {
        const privacyOverrideKey = `privacy_override_${patientId}_${userId}`;
        const privacyOverrideData = localStorage.getItem(privacyOverrideKey);
        
        if (privacyOverrideData) {
          try {
            const parsedData = JSON.parse(privacyOverrideData);
            const expiresAt = new Date(parsedData.expires_at);
            const now = new Date();
            
            if (expiresAt.getTime() > now.getTime()) {
              privacyOverrideEnabled = true;
              setPrivacySettingsEnabled(true);
              // Ensure global override flags are also set correctly
              localStorage.setItem('global_privacy_override_active', 'true');
              localStorage.setItem('global_privacy_override_expires', expiresAt.toISOString());
            } else {
              // Clear expired data
              localStorage.removeItem(privacyOverrideKey);
              localStorage.removeItem('global_privacy_override_active');
              localStorage.removeItem('global_privacy_override_expires');
              setPrivacySettingsEnabled(false);
            }
          } catch (error) {
            console.error("Error parsing privacy override data:", error);
          }
        } else {
          // No privacy override data found, ensure state is properly reset
          setPrivacySettingsEnabled(false);
          localStorage.removeItem('global_privacy_override_active');
          localStorage.removeItem('global_privacy_override_expires');
        }
      }

      // Use the specific patient ID in the URL with query parameters for emergency access
      const url = new URL(`/api/patient/${patientId}/data`, window.location.origin);
      
      // Add privacy override parameter if enabled
      if (privacyOverrideEnabled) {
        url.searchParams.append('privacy_override', 'true');
        console.log("Privacy override is active, adding to request");
      } else {
        console.log("Privacy override is NOT active, standard privacy settings will apply");
      }
      
      if (hasValidEmergencyAccess && currentEmergencyAccessData) {
        url.searchParams.append('emergency_access', 'true');
        
        if (currentEmergencyAccessData.dataTypeId) {
          url.searchParams.append('data_type_id', currentEmergencyAccessData.dataTypeId.toString());
        }
        
        if (currentEmergencyAccessData.expiresAt) {
          // Format the expires_at date without timezone information
          const formattedExpiry = currentEmergencyAccessData.expiresAt.replace('Z', '');
          url.searchParams.append('expires_at', formattedExpiry);
        }
        
        if (currentEmergencyAccessData.dataPoints && currentEmergencyAccessData.dataPoints.length > 0) {
          url.searchParams.append('data_points', JSON.stringify(currentEmergencyAccessData.dataPoints));
        }
        
        console.log("Added emergency access query params:", {
          data_type_id: currentEmergencyAccessData.dataTypeId,
          expires_at: url.searchParams.get('expires_at'),
          data_points: currentEmergencyAccessData.dataPoints
        });
      }

      console.log("Fetching data from URL:", url.toString());
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error("API Error:", response.status, errorText);
        throw new Error(`Failed to fetch patient data: ${errorText}`);
      }
      
      const data = await response.json();
      
      // Normalize data categories to ensure consistent naming
      const normalizedData = normalizeDataCategories(data);
      
      // Debug received data and privacy settings
      console.log("Received patient data:", {
        hasDataCategories: {
          "Health Data": !!normalizedData["Health Data"],
          "Safety Data": !!normalizedData["Safety Data"],
          "Routine Data": !!normalizedData["Routine Data"],
          "Communication Data": !!normalizedData["Communication Data"]
        },
        privacySettings: normalizedData.privacySettings ? {
          dataTypes: Object.keys(normalizedData.privacySettings.dataTypeSettings || {})
        } : "No privacy settings"
      });
      
      // If we have privacy settings in the data, apply them
      if (normalizedData.privacySettings) {
        // Ensure all data type settings exist for proper filtering
        if (normalizedData.privacySettings.dataTypeSettings) {
          // Make sure all data types (1-4) have settings, using defaults if needed
          for (let i = 1; i <= 4; i++) {
            const dataTypeIdStr = i.toString();
            if (!normalizedData.privacySettings.dataTypeSettings[dataTypeIdStr]) {
              console.log(`Adding missing default setting for data type ${i}`);
              normalizedData.privacySettings.dataTypeSettings[dataTypeIdStr] = {
                dataTypeId: i,
                accessLevelId: 2, // Default to Emergency Only
                overrideType: 'emergency_only'
              };
            }
          }
        }
        
        const filteredData = filterDataByPrivacySettings(normalizedData, normalizedData.privacySettings, currentEmergencyAccessData || {
          accessGranted: false,
          dataTypeId: null,
          expiresAt: null,
          dataPoints: [],
          isPrivacyOverride: false
        });
        
        // Debug results of filtering
        console.log("After filtering:", {
          hasFilteredCategories: {
            "Health Data": !!filteredData["Health Data"],
            "Safety Data": !!filteredData["Safety Data"],
            "Routine Data": !!filteredData["Routine Data"],
            "Communication Data": !!filteredData["Communication Data"]
          },
          healthRestriction: filteredData["Health Data"]?.__restrictionMessage,
          safetyRestriction: filteredData["Safety Data"]?.__restrictionMessage,
          routineRestriction: filteredData["Routine Data"]?.__restrictionMessage,
          communicationRestriction: filteredData["Communication Data"]?.__restrictionMessage
        });
        
        setPatientData(filteredData);
      } else {
        setPatientData(normalizedData);
      }
      
      // Check if privacy settings are enabled in the response or from our local override
      if (normalizedData.privacySettingsEnabled || privacyOverrideEnabled) {
        setPrivacySettingsEnabled(true);
      }
      
      // Update the emergency access state from our regular emergency access data
      if (currentEmergencyAccessData) {
        setEmergencyAccessData(currentEmergencyAccessData);
      }
      
      setLoading(false);
    } catch (error) {
      console.error("Error fetching patient data:", error);
      setError('Failed to load patient data. Please try again later.');
      setLoading(false);
    }
  };

  const fetchPatientDataWithExistingSettings = async (patientId: number, privacySettings: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/caregiver_login');
        return;
      }

      // Get the current emergency access data for this patient
      const regularEmergencyKey = `emergency_data_access_${patientId}`;
      const emergencyData = localStorage.getItem(regularEmergencyKey);
      
      let hasValidEmergencyAccess = false;
      let currentEmergencyAccessData = null;

      if (emergencyData) {
        try {
          const parsedData = JSON.parse(emergencyData);
          if (parsedData.expiresAt) {
            const expiresAt = new Date(parsedData.expiresAt);
            const now = new Date();
            if (expiresAt.getTime() > now.getTime()) {
              hasValidEmergencyAccess = true;
              currentEmergencyAccessData = parsedData;
            } else {
              // Clear expired data
              localStorage.removeItem(regularEmergencyKey);
            }
          }
        } catch (error) {
          console.error("Error parsing emergency access data:", error);
        }
      }

      // Use the specific patient ID in the URL with query parameters for emergency access
      const url = new URL(`/api/patient/${patientId}/data`, window.location.origin);
      
      // Add privacy override parameter if enabled
      if (privacySettingsEnabled) {
        url.searchParams.append('privacy_override', 'true');
      }
      
      if (hasValidEmergencyAccess && currentEmergencyAccessData) {
        url.searchParams.append('emergency_access', 'true');
        url.searchParams.append('data_type_id', currentEmergencyAccessData.dataTypeId?.toString() || '');
        
        // Format the expires_at to be timezone-naive
        const formattedExpiry = currentEmergencyAccessData.expiresAt 
          ? currentEmergencyAccessData.expiresAt.replace('Z', '') 
          : '';
        url.searchParams.append('expires_at', formattedExpiry);
        
        url.searchParams.append('data_points', JSON.stringify(currentEmergencyAccessData.dataPoints));
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        localStorage.removeItem('token');
        navigate('/caregiver_login');
        return;
      }

      const data = await response.json();
      
      // Apply privacy settings filtering using the current emergency access data
      const filteredData = filterDataByPrivacySettings(
        data, 
        privacySettings,
        currentEmergencyAccessData || {
          accessGranted: false,
          dataTypeId: null,
          expiresAt: null,
          dataPoints: [],
          isPrivacyOverride: false
        }
      );
      
      setPatientData(filteredData);

      // Update emergency access state if needed
      if (currentEmergencyAccessData) {
        setEmergencyAccessData(currentEmergencyAccessData);
      }
    } catch (error) {
      console.error('Error fetching patient data:', error);
      setError('Failed to load patient data');
    }
  };

  const handlePatientSelect = (patient: any) => {
    // Clear existing emergency access data when switching patients
    setEmergencyAccessData({
      accessGranted: false,
      dataTypeId: null,
      expiresAt: null,
      dataPoints: [],
      isPrivacyOverride: false,
      patientId: null
    });
    
    setSelectedPatient(patient);
    fetchPatientData(patient.id);
    // Store the selected patient ID in localStorage for other components to use
    localStorage.setItem('currentPatientId', patient.id.toString());
    // Also store in sessionStorage as a backup
    sessionStorage.setItem('selectedPatient', JSON.stringify(patient));
  };

  // Fix the formatDataName function to normalize to standard display names
  const formatDataName = (key: string): string => {
    // First standardize the key
    const standardKey = key.toLowerCase().replace(/ /g, '_');
    
    // Special debugging for our problem data points
    if (standardKey === 'heart_rate' || standardKey === 'breathing_rate' || 
        standardKey === 'daily_steps' || standardKey === 'activity' || standardKey === 'steps') {
      console.log(`DEBUG: formatDataName called with key "${key}" (${standardKey})`);
    }
    
    // Try to find a matching data point in our standardized categories
    for (const category of DATA_CATEGORIES) {
      const dataPoint = category.dataPoints.find(dp => 
        dp.apiKey === standardKey || 
        dp.id === standardKey
      );
      if (dataPoint) {
        // Log matches for our problem data points
        if (standardKey === 'heart_rate' || standardKey === 'breathing_rate' || 
            standardKey === 'daily_steps' || standardKey === 'activity' || standardKey === 'steps') {
          console.log(`DEBUG: formatDataName found match: "${dataPoint.displayName}"`);
        }
        return dataPoint.displayName;
      }
    }
    
    // Fall back to legacy mappings if standard mapping not found
    const nameMap: Record<string, string> = {
      'heart_rate': 'Heart Rate',
      'breathing_rate': 'Breathing Rate',
      'medication': 'Medication Status',
      'medication_status': 'Medication Status',
      'smart_lock': 'Door Lock Status',
      'motion_sensors': 'Motion Detection',
      'camera': 'Last Camera Check',
      'sleep': 'Sleep Time',
      'last_meal': 'Last Meal',
      'meals': 'Last Meal',
      'daily_steps': 'Daily Steps',
      'activity': 'Daily Steps',
      'steps': 'Daily Steps',
      'missed_calls': 'Recent Calls',
      'unread_messages': 'Recent Messages',
      'last_social_activity': 'Social Activity'
    };
    
    // Return the mapped name or format the key as a title
    return nameMap[standardKey] || key.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const renderDataSection = (sectionTitle: string, data?: PatientDataCategory) => {
    if (!data || typeof data !== 'object') {
      return <div className="text-gray-500">No data available</div>;
    }
    
    // Get regular data entries (excluding special properties)
    const regularData = Object.entries(data).filter(([key]) => !key.startsWith('__'));
    
    if (regularData.length === 0) {
      return <div className="text-gray-500">No data available</div>;
    }
    
    // Map section title to normalized category for data access control
    const normalizedCategory: string = (() => {
      const lowerTitle = sectionTitle.toLowerCase();
      if (lowerTitle.includes('health')) return 'Health Data';
      if (lowerTitle.includes('safety')) return 'Safety Data';
      if (lowerTitle.includes('daily') || lowerTitle.includes('routine')) return 'Routine Data';
      if (lowerTitle.includes('communication') || lowerTitle === 'communication') return 'Communication Data';
      // For the overview tab entries that might have unique names
      if (lowerTitle === 'recent calls' || lowerTitle === 'recent messages' || 
          lowerTitle === 'social activity' || lowerTitle.includes('communication')) {
        return 'Communication Data';
      }
      return sectionTitle;
    })();
    
    return (
      <div className="space-y-3">
        {regularData.map(([key, value]) => (
          <DataCard 
            key={key} 
            title={formatDataName(key)} 
            data={value} 
            category={normalizedCategory}
            emergencyAccessData={emergencyAccessData}
          />
        ))}
        
        {/* Render restriction message if present */}
        {data.__restrictionMessage && (
          <CategoryMessage 
            onRequestAccess={handleRequestAccess}
            data={data}
          />
        )}
      </div>
    );
  };

  // Refresh patient data when needed
  const refreshPatientData = async () => {
    if (selectedPatient) {
      await fetchPatientData(selectedPatient.id);
    }
  };

  // Check for privacy setting updates
  useEffect(() => {
    const pollingInterval = setInterval(async () => {
      if (selectedPatient) {
        try {
          const token = localStorage.getItem('token');
          if (!token) return;
          
          const response = await fetch(`/api/patients/${selectedPatient.id}/privacy-settings/timestamp`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (response.status === 401) {
            console.log("Authentication error checking privacy settings");
            clearInterval(pollingInterval);
            return;
          }
          
          if (!response.ok) return;
          
          const data = await response.json();
          const lastUpdateTime = data.lastUpdateTime;
          
          // If we have a stored timestamp and it's older than the server's timestamp
          const storedTimestamp = localStorage.getItem(`patient_${selectedPatient.id}_privacy_timestamp`);
          if (storedTimestamp && parseInt(storedTimestamp) < lastUpdateTime) {
            // Refresh the data
            await refreshPatientData();
            // Update the stored timestamp
            localStorage.setItem(`patient_${selectedPatient.id}_privacy_timestamp`, lastUpdateTime.toString());
          } else if (!storedTimestamp) {
            // If we don't have a stored timestamp, store the current one
            localStorage.setItem(`patient_${selectedPatient.id}_privacy_timestamp`, lastUpdateTime.toString());
          }
        } catch (error) {
          console.error('Error checking for privacy updates:', error);
        }
      }
    }, 3000); // Check every 3 seconds
    
    return () => clearInterval(pollingInterval);
  }, [selectedPatient]);

  // Add this effect to check for privacy override status whenever the component renders or selectedPatient changes
  useEffect(() => {
    if (!selectedPatient) return;
    
    const userId = localStorage.getItem('user_id');
    if (!userId) return;
    
    // Check for privacy override
    const privacyOverrideKey = `privacy_override_${selectedPatient.id}_${userId}`;
    const privacyOverrideData = localStorage.getItem(privacyOverrideKey);
    
    if (privacyOverrideData) {
      try {
        const parsedData = JSON.parse(privacyOverrideData);
        const expiresAt = new Date(parsedData.expires_at);
        const now = new Date();
        
        // Enable privacy settings if override is active and not expired
        if (expiresAt.getTime() > now.getTime() && parsedData.is_privacy_override) {
          setPrivacySettingsEnabled(true);
          
          // Ensure global override flags are also set for components that depend on them
          localStorage.setItem('global_privacy_override_active', 'true');
          localStorage.setItem('global_privacy_override_expires', expiresAt.toISOString());
          
          console.log(`Privacy override active until ${expiresAt.toLocaleTimeString()}`);
        } else {
          // Clear expired data and reset state
          setPrivacySettingsEnabled(false);
          localStorage.removeItem(privacyOverrideKey);
          localStorage.removeItem('global_privacy_override_active');
          localStorage.removeItem('global_privacy_override_expires');
          
          console.log('Cleared expired privacy override data');
          
          // Refresh data with proper privacy settings
          fetchPatientData(selectedPatient.id);
          
          // Show notification that privacy override has expired
          toast('Privacy settings override has expired');
        }
      } catch (error) {
        console.error("Error parsing privacy override data:", error);
        setPrivacySettingsEnabled(false);
      }
    } else {
      // No override data exists, ensure state is consistent
      setPrivacySettingsEnabled(false);
      localStorage.removeItem('global_privacy_override_active');
      localStorage.removeItem('global_privacy_override_expires');
    }
  }, [selectedPatient]);

  // Add timer effect for privacy override
  useEffect(() => {
    if (!privacySettingsEnabled) {
      setPrivacyOverrideTimeRemaining(null);
      return;
    }

    const updateTimer = () => {
      const expiresAtStr = localStorage.getItem('global_privacy_override_expires');
      if (!expiresAtStr) return;
      
      const expiresAt = new Date(expiresAtStr);
      const now = new Date();
      const timeRemainingMs = expiresAt.getTime() - now.getTime();
      
      if (timeRemainingMs <= 0) {
        setPrivacySettingsEnabled(false);
        setPrivacyOverrideTimeRemaining(null);
        localStorage.removeItem('global_privacy_override_active');
        localStorage.removeItem('global_privacy_override_expires');
        
        // Remove patient-specific privacy override
        const userId = localStorage.getItem('user_id');
        if (selectedPatient && userId) {
          const privacyOverrideKey = `privacy_override_${selectedPatient.id}_${userId}`;
          localStorage.removeItem(privacyOverrideKey);
        }

        // Refresh patient data when override expires
        if (selectedPatient) {
          setTimeout(() => {
            fetchPatientData(selectedPatient.id);
          }, 100); // Small delay to ensure all localStorage changes are processed
        }
        
        // Show notification when override expires
        toast('Privacy override access has expired');
        
        return;
      }

      setPrivacyOverrideTimeRemaining({
        minutes: Math.floor(timeRemainingMs / 60000),
        seconds: Math.floor((timeRemainingMs % 60000) / 1000)
      });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [privacySettingsEnabled, selectedPatient]);

  // Update this function to also set global privacy override flags
  const handlePrivacyOverrideRequest = async (request: EmergencyAccessRequest) => {
    if (!selectedPatient) return;

    try {
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('user_id');
      if (!token || !userId) {
        navigate('/caregiver_login');
        return;
      }

      // Create expiration time in UTC
      const expiresAt = new Date(Date.now() + request.durationMinutes * 60000);
      // Keep the full ISO string with timezone information for consistent parsing
      const expiresAtISO = expiresAt.toISOString();

      console.log(`Setting privacy override to expire at: ${expiresAtISO}`);
      
      const response = await fetch('/api/emergency-access/privacy-override', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...request,
          patientId: selectedPatient.id,
          isPrivacyOverride: true,
          expiresAt: expiresAtISO
        })
      });

      if (!response.ok) {
        throw new Error('Failed to request privacy override access');
      }

      // Store privacy override data in dedicated key
      const privacyOverrideKey = `privacy_override_${selectedPatient.id}_${userId}`;
      localStorage.setItem(privacyOverrideKey, JSON.stringify({
        expires_at: expiresAtISO,
        data_type_id: request.dataTypeId,
        is_privacy_override: true,
        data_points: request.dataPoints
      }));
      
      // Set global privacy override flags for other components to use
      localStorage.setItem('global_privacy_override_active', 'true');
      localStorage.setItem('global_privacy_override_expires', expiresAtISO);
      
      // Enable privacy settings
      setPrivacySettingsEnabled(true);
      
      toast.success('Privacy override access granted');
      setShowPrivacyOverrideModal(false);
      
      // Refresh patient data to reflect the new privacy settings
      fetchPatientData(selectedPatient.id);
    } catch (error) {
      console.error('Error requesting privacy override:', error);
      toast.error('Failed to request privacy override access');
    }
  };

  const handleRegularEmergencyRequest = async (request: EmergencyAccessRequest) => {
    if (!selectedPatient) return;

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/caregiver_login');
        return;
      }

      // Create expiration time in UTC
      const expiresAt = new Date(Date.now() + request.durationMinutes * 60000);
      // Store as ISO string but include timezone (Z) for consistent UTC handling
      const expiresAtUTC = expiresAt.toISOString();

      // Check for existing emergency access and clear it if it exists
      const regularEmergencyKey = `emergency_data_access_${selectedPatient.id}`;
      const existingAccess = localStorage.getItem(regularEmergencyKey);
      if (existingAccess) {
        // Let user know about the expiration of previous emergency access
        toast('Previous emergency access has expired');
        localStorage.removeItem(regularEmergencyKey);
      }

      // Log the exact data points that are being requested
      console.log("Requesting emergency access:");
      console.log("- Data Type ID:", request.dataTypeId);
      console.log("- Duration (minutes):", request.durationMinutes);
      console.log("- Expires At:", expiresAtUTC);
      console.log("- Data Points:", request.dataPoints);

      const response = await fetch('/api/emergency-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...request,
          patientId: selectedPatient.id,
          isPrivacyOverride: false,
          expiresAt: expiresAtUTC
        })
      });

      if (!response.ok) {
        throw new Error('Failed to request emergency access');
      }

      // Update the emergency access data
      const newEmergencyData = {
        accessGranted: true,
        dataTypeId: request.dataTypeId,
        expiresAt: expiresAtUTC,
        dataPoints: request.dataPoints,
        isPrivacyOverride: false,
        patientId: selectedPatient.id  // Store the patient ID to ensure it applies only to this patient
      };

      // Log the emergency access data being saved
      console.log("Saving emergency access data:", newEmergencyData);

      // Store in state for immediate use
      setEmergencyAccessData(newEmergencyData);
      
      // Store in dedicated localStorage key
      localStorage.setItem(regularEmergencyKey, JSON.stringify(newEmergencyData));
      
      // Show toast only after setting up the data
      toast.success('Emergency access granted');
      setShowEmergencyModal(false);
      
      // Refresh patient data to reflect the new access
      fetchPatientData(selectedPatient.id);
    } catch (error) {
      console.error('Error requesting emergency access:', error);
      toast.error('Failed to request emergency access');
    }
  };

  // Add a function to handle explicit approval requests
  const handleRequestAccess = async (dataTypeId: number) => {
    if (!selectedPatient) return;
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/caregiver_login');
        return;
      }
      
      // Get the current privacy setting for this data type
      const setting = selectedPatient.privacySettings?.dataTypeSettings?.[dataTypeId];
      const isLimitedApproval = setting?.accessLevelId === 3;
      
      // Get the data points that require approval for Limited with Approval
      let dataPoints: string[] = [];
      if (isLimitedApproval && setting?.specificDataFields) {
        dataPoints = Array.isArray(setting.specificDataFields) ? 
          [...setting.specificDataFields] : 
          [setting.specificDataFields];
      }
      
      const dataTypeNames = {
        1: "Health Data",
        2: "Safety Data",
        3: "Routine Data",
        4: "Communication Data"
      };
      
      const response = await fetch('/api/explicit-approval-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          dataTypeId: dataTypeId,
          durationMinutes: 60, // Default to 1 hour
          reason: `Requesting access to ${dataTypeNames[dataTypeId as keyof typeof dataTypeNames]}`,
          dataPoints: dataPoints // Include specific data points for Limited with Approval
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success("Access request submitted successfully", {
          style: {
            fontSize: '1.1rem'
          }
        });
      } else {
        toast.error(`Request failed: ${data.detail || 'Unknown error'}`);
      }
    } catch (error) {
      console.error("Error requesting access:", error);
      toast.error("Failed to submit access request");
    }
  };

  // Add this effect to listen for privacy setting updates
  useEffect(() => {
    const handlePrivacyUpdate = (event: CustomEvent<any>) => {
      if (selectedPatient && (event.detail.type === 'explicit_approval' || event.detail.type === 'privacy_settings_access')) {
        // Refresh the patient data
        fetchPatientData(selectedPatient.id);
        
        // Show a toast notification
        if (event.detail.action === 'approve') {
          toast.success(`Access granted: ${event.detail.message || 'Data is now available.'}`);
        } else if (event.detail.action === 'reject') {
          toast.error(`Access denied: ${event.detail.message || 'Your request was rejected.'}`);
        }
      }
    };

    // Add event listener with type assertion
    window.addEventListener('privacySettingsUpdated', handlePrivacyUpdate as EventListener);

    // Cleanup
    return () => {
      window.removeEventListener('privacySettingsUpdated', handlePrivacyUpdate as EventListener);
    };
  }, [selectedPatient, fetchPatientData]);

  // Effect to handle emergency access expiration
  useEffect(() => {
    if (emergencyAccessData.accessGranted && emergencyAccessData.expiresAt) {
      // Convert expiresAt to UTC string to ensure consistent comparison
      const expiresAt = new Date(emergencyAccessData.expiresAt);
      const now = new Date();
      
      // Compare using UTC timestamps
      if (expiresAt.getTime() <= now.getTime()) {
        // Clear expired emergency access
        const expiredData = {
          accessGranted: false,
          dataTypeId: null,
          expiresAt: null,
          dataPoints: [],
          isPrivacyOverride: false,
          patientId: null
        };
        setEmergencyAccessData(expiredData);
        
        // Remove from localStorage
        if (selectedPatient) {
          const regularEmergencyKey = `emergency_data_access_${selectedPatient.id}`;
          localStorage.removeItem(regularEmergencyKey);
        }
        
        // Refresh patient data to revert to original data access
        if (selectedPatient) {
          fetchPatientData(selectedPatient.id);
        }
        
        toast('Emergency access has expired');
      }
    }
  }, [emergencyAccessData, selectedPatient]);

  // Effect to handle privacy override expiration
  useEffect(() => {
    const userId = localStorage.getItem('user_id');
    if (!selectedPatient || !userId) return;
    
    // Check if we have valid privacy override emergency access
    const privacyOverrideKey = `privacy_override_${selectedPatient.id}_${userId}`;
    const privacyOverrideData = localStorage.getItem(privacyOverrideKey);
    
    if (privacyOverrideData) {
      try {
        const parsedData = JSON.parse(privacyOverrideData);
        const expiresAt = new Date(parsedData.expires_at);
        const now = new Date();
        
        // Enable privacy settings if override is active and not expired
        if (expiresAt.getTime() > now.getTime() && parsedData.is_privacy_override) {
          setPrivacySettingsEnabled(true);
          
          // Ensure global override flags are also set for components that depend on them
          localStorage.setItem('global_privacy_override_active', 'true');
          localStorage.setItem('global_privacy_override_expires', expiresAt.toISOString());
          
          console.log(`Privacy override active until ${expiresAt.toLocaleTimeString()}`);
        } else {
          // Clear expired data and reset state
          setPrivacySettingsEnabled(false);
          localStorage.removeItem(privacyOverrideKey);
          localStorage.removeItem('global_privacy_override_active');
          localStorage.removeItem('global_privacy_override_expires');
          
          console.log('Cleared expired privacy override data');
          
          // Refresh data with proper privacy settings
          fetchPatientData(selectedPatient.id);
          
          // Show notification that privacy override has expired
          toast('Privacy settings override has expired');
        }
      } catch (error) {
        console.error("Error parsing privacy override data:", error);
        setPrivacySettingsEnabled(false);
      }
    } else {
      // No override data exists, ensure state is consistent
      setPrivacySettingsEnabled(false);
      localStorage.removeItem('global_privacy_override_active');
      localStorage.removeItem('global_privacy_override_expires');
    }
  }, [selectedPatient]);

  if (loading && !selectedPatient) {
    return <div className="text-center p-8">Loading patients...</div>;
  }

  if (error && !selectedPatient) {
    return <div className="text-center text-red-500 p-8">{error}</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Include the NotificationCenter */}
      <NotificationCenter />
      
      {/* Header Section */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-1">Welcome, {caregiverName}</h1>
              <p className="text-xl text-gray-600">Monitoring and supporting patient care</p>
            </div>
            <div className="mt-4 md:mt-0 flex space-x-3">
              {/* Emergency Access Button */}
              <div className="fixed bottom-6 right-6">
                <div className="relative group">
                  <button
                    onClick={() => setShowEmergencyModal(true)}
                    className="bg-red-600 text-white px-6 py-3 rounded-full shadow-lg hover:bg-red-700 focus:outline-none flex items-center"
                  >
                    <FaExclamationTriangle className="mr-2" />
                    Emergency Access
                  </button>
                  
                  {/* Dropdown Menu */}
                  <div className="absolute bottom-full right-0 mb-2 w-64 bg-white rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
                    <div className="p-4">
                      <h3 className="text-lg font-semibold mb-2">Emergency Access Options</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        Choose the type of emergency access you need. Both options will notify the patient.
                      </p>
                      
                      <button
                        onClick={() => {
                          setShowEmergencyModal(true);
                          setShowPrivacyOverrideModal(false);
                        }}
                        className="w-full bg-red-600 text-white px-4 py-2 rounded-lg mb-2 hover:bg-red-700 focus:outline-none"
                      >
                        Access Patient Data
                      </button>
                      
                      <button
                        onClick={() => {
                          setShowPrivacyOverrideModal(true);
                          setShowEmergencyModal(false);
                        }}
                        className="w-full bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 focus:outline-none"
                      >
                        Override Privacy Settings
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Dementia Stage Settings Button */}
              <div className="fixed bottom-6 left-6">
                <button
                  onClick={() => setShowDementiaStageSettingsModal(true)}
                  className="bg-blue-600 text-white px-6 py-3 rounded-full shadow-lg hover:bg-blue-700 focus:outline-none flex items-center"
                >
                  <FaCog className="mr-2" />
                  Dementia Stage Settings
                </button>
              </div>
              
              <Link 
                to="/notifications" 
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors duration-200 flex items-center"
              >
                <FaBell className="h-5 w-5 mr-2" />
                Notifications
              </Link>
              
              <Link 
                to="/privacy-preferences" 
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors duration-200 flex items-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
                Privacy Settings
              </Link>
              
              <button 
                className="bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300 transition-colors duration-200 flex items-center"
                onClick={() => {
                  localStorage.removeItem('token');
                  navigate('/caregiver_login');
                }}
              >
                <FaSignOutAlt className="h-5 w-5 mr-2" />
                Sign Out
              </button>
            </div>
          </div>
          
          {/* Tab Navigation */}
          <div className="mt-6 bg-white shadow-sm overflow-x-auto">
            <div className="flex">
              {[
                { 
                  id: 'overview', 
                  label: 'Overview',
                  icon: (
                    <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                    </svg>
                  )
                },
                { 
                  id: 'health', 
                  label: 'Health Status',
                  icon: (
                    <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  )
                },
                { 
                  id: 'safety', 
                  label: 'Safety Status',
                  icon: (
                    <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  )
                },
                { 
                  id: 'daily', 
                  label: 'Daily Activities',
                  icon: (
                    <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  )
                },
                { 
                  id: 'communication', 
                  label: 'Communication',
                  icon: (
                    <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  )
                }
              ].map((tab) => (
                <button 
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-4 font-medium whitespace-nowrap transition-colors duration-200 flex items-center ${
                    activeTab === tab.id 
                      ? 'text-blue-600 border-b-2 border-blue-600' 
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main content area */}
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Patient List Sidebar */}
          <div className="w-full md:w-64">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-8">
              <h2 className="text-xl font-semibold mb-4 text-gray-800">Your Patients</h2>
              <div className="space-y-3">
                {patients.map((patient) => (
                  <div 
                    key={patient.id}
                    onClick={() => handlePatientSelect(patient)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors duration-200 ${
                      selectedPatient?.id === patient.id 
                        ? 'bg-blue-50 border border-blue-200' 
                        : 'bg-gray-50 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    <div className="flex items-center">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-lg font-bold mr-3">
                        {patient.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-medium text-gray-800">{patient.name}</div>
                        <div className="text-sm text-gray-500">{patient.dementia_stage}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1">
            {selectedPatient ? (
              <>
                {/* Patient Profile */}
                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-16 h-16 rounded-full bg-blue-200 flex items-center justify-center text-blue-700 text-2xl font-medium">
                      {selectedPatient.name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-2xl font-semibold text-gray-800">{selectedPatient.name}</h2>
                      <p className="text-gray-600">Patient ID: {selectedPatient.id}</p>
                    </div>
                    
                    {/* Privacy Override Indicator */}
                    {privacySettingsEnabled && (
                      <div className="ml-auto">
                        <div className="bg-purple-100 border border-purple-400 text-purple-700 px-4 py-2 rounded-md flex items-center">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                          </svg>
                          <span className="mr-2">Privacy Override Active</span>
                          {privacyOverrideTimeRemaining && (
                            <span className="text-sm bg-purple-200 px-2 py-1 rounded ml-1">
                              {privacyOverrideTimeRemaining.minutes}m {privacyOverrideTimeRemaining.seconds}s
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
                    <div className="border-b border-gray-100 pb-2 md:border-b-0 md:border-r md:pr-4">
                      <div className="text-sm text-gray-500">Age</div>
                      <div className="font-medium text-gray-800">{selectedPatient.age}</div>
                    </div>
                    <div className="border-b border-gray-100 pb-2 md:border-b-0 md:border-r md:pr-4">
                      <div className="text-sm text-gray-500">Dementia Stage</div>
                      <div className="font-medium text-gray-800">{selectedPatient.dementia_stage}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-500">Relationship</div>
                      <div className="font-medium text-gray-800">{selectedPatient.relationship || 'Child'}</div>
                    </div>
                  </div>
                </div>

                {/* Overview Tab */}
                {activeTab === 'overview' && patientData && (
                  <div className="space-y-6">
                    {/* Patient Overview Card */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <h2 className="text-xl font-semibold mb-4 text-gray-800">Patient Overview</h2>
                      <p className="text-gray-600 mb-4">
                        This dashboard provides you with real-time information about {selectedPatient.name}'s health, safety, and daily activities.
                        You can use the tabs below to navigate to specific information categories.
                      </p>
                    </div>
                    
                    {/* Main data sections in 4 columns */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Health Status */}
                      <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                          <h2 className="text-lg font-semibold text-gray-800">Health Status</h2>
                        </div>
                        <div className="p-6">
                          {renderDataSection("Health Status", patientData["Health Data"])}
                        </div>
                      </div>

                      {/* Safety Status */}
                      <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          <h2 className="text-lg font-semibold text-gray-800">Safety Status</h2>
                        </div>
                        <div className="p-6">
                          {renderDataSection("Safety Status", patientData["Safety Data"])}
                        </div>
                      </div>

                      {/* Daily Activities */}
                      <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <h2 className="text-lg font-semibold text-gray-800">Daily Activities</h2>
                        </div>
                        <div className="p-6">
                          {renderDataSection("Daily Activities", patientData["Routine Data"])}
                        </div>
                      </div>

                      {/* Communication Section */}
                      <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                          </svg>
                          <h2 className="text-lg font-semibold text-gray-800">Communication</h2>
                        </div>
                        <div className="p-6">
                          {renderDataSection("Communication", patientData["Communication Data"])}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Health Tab */}
                {activeTab === 'health' && patientData && (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4">Health Status</h2>
                    {renderDataSection("Health Status", patientData["Health Data"])}
                  </div>
                )}

                {/* Safety Tab */}
                {activeTab === 'safety' && patientData && (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4">Safety Status</h2>
                    {renderDataSection("Safety Status", patientData["Safety Data"])}
                  </div>
                )}

                {/* Daily Routine Tab */}
                {activeTab === 'daily' && patientData && (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4">Daily Activities</h2>
                    {renderDataSection("Daily Routine", patientData["Routine Data"])}
                  </div>
                )}

                {/* Communication Tab */}
                {activeTab === 'communication' && patientData && (
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <h2 className="text-xl font-semibold mb-4">Communication</h2>
                    {renderDataSection("Communication", patientData["Communication Data"])}
                  </div>
                )}

                {loading && (
                  <div className="bg-white rounded-lg shadow-md p-6 text-center">
                    <div className="text-lg text-gray-500">Loading patient data...</div>
                  </div>
                )}
              </>
            ): (
              <div className="text-center p-8">
                <p className="text-gray-500">Select a patient to get started</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white mt-12 border-t border-gray-200">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="text-center text-gray-500 text-sm">
            <p>
              This system is designed to support individuals with mild dementia and their caregivers.
              <br />
              For technical support, please contact your administrator.
            </p>
          </div>
        </div>
      </div>

      {/* Emergency Access Modal */}
      <EmergencyAccessModal
        isOpen={showEmergencyModal}
        onClose={() => setShowEmergencyModal(false)}
        onSubmit={handleRegularEmergencyRequest}
        patientId={selectedPatient?.id || null}
        patientName={selectedPatient?.name || ''}
        mode="regular"
      />

      {/* Privacy Override Modal */}
      <EmergencyAccessModal
        isOpen={showPrivacyOverrideModal}
        onClose={() => setShowPrivacyOverrideModal(false)}
        onSubmit={handlePrivacyOverrideRequest}
        patientId={selectedPatient?.id || null}
        patientName={selectedPatient?.name || ''}
        mode="privacy"
      />

      {/* Dementia Stage Settings Modal */}
      <DementiaStageSettingsModal 
        isOpen={showDementiaStageSettingsModal}
        onClose={() => setShowDementiaStageSettingsModal(false)}
        patientId={selectedPatient?.id || null}
        patientName={selectedPatient?.name || ''}
      />
    </div>
  );
};

// Export the component (to avoid the unused variable warning)
export const StatusCard: React.FC<StatusCardProps> = ({ title, value, status }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'normal': return 'bg-green-100 text-green-800';
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'alert': return 'bg-red-100 text-red-800';
      case 'info': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="bg-white rounded-lg border p-4">
      <div className="text-sm text-gray-500 mb-1">{title}</div>
      <div className="text-lg font-semibold">{value}</div>
      <div className={`text-xs mt-2 px-2 py-1 rounded-full inline-block ${getStatusColor()}`}>
        {status}
      </div>
    </div>
  );
};

// Export the component (to avoid the unused variable warning)
export const TimelineItem: React.FC<TimelineItemProps> = ({ time, event, category }) => {
  const getCategoryColor = () => {
    switch (category) {
      case 'health': return 'bg-green-500';
      case 'safety': return 'bg-yellow-500';
      case 'routine': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="flex items-center space-x-3">
      <div className={`w-2 h-2 rounded-full ${getCategoryColor()}`} />
      <div className="text-sm text-gray-500">{time}</div>
      <div className="text-sm font-medium">{event}</div>
    </div>
  );
};

// Enhanced data card component (hidden data is grayed out)
const DataCard: React.FC<{ 
  title: string, 
  data: any, 
  category: string,
  emergencyAccessData?: {
    expiresAt: string | null;
    accessGranted: boolean;
    dataTypeId: number | null;
    dataPoints: string[];
    isPrivacyOverride?: boolean;
    patientId?: number | null;
  }
}> = ({ 
  title, 
  data, 
  category,
  emergencyAccessData = {
    expiresAt: null,
    accessGranted: false,
    dataTypeId: null,
    dataPoints: [],
    isPrivacyOverride: false,
    patientId: null
  }
}) => {
  const [timeRemaining, setTimeRemaining] = useState<{minutes: number, seconds: number} | null>(null);
  
  // Get current patient ID from localStorage
  const currentPatientId = parseInt(localStorage.getItem('currentPatientId') || '0', 10);

  // Helper function to map category names to dataTypeId using the same mapping as filterDataByPrivacySettings
  const categoryToDataTypeId = (category: string): number | null => {
    // Use our standardized category mapping
    const categoryMap = getCategoryNameMapping();
    return categoryMap[category.toLowerCase().trim()] || null;
  };
  
  // // Check if this specific data point is in the emergency access list
  // const isDataPointInEmergencyList = (): boolean => {
  //   if (!emergencyAccessData.dataPoints || emergencyAccessData.dataPoints.length === 0) return false;
    
  //   // Find the standardized data point that matches this title
  //   const standardizedDataPoint = DATA_CATEGORIES.flatMap(category => 
  //     category.dataPoints.filter(dp => 
  //       dp.displayName === title || 
  //       dp.displayName.toLowerCase() === title.toLowerCase()
  //     )
  //   )[0];
    
  //   if (!standardizedDataPoint) {
  //     // If no standardized data point found, fall back to direct matching
  //     return emergencyAccessData.dataPoints.includes(title);
  //   }
    
  //   // Check if the standardized data point display name is in the emergency access list
  //   return emergencyAccessData.dataPoints.includes(standardizedDataPoint.displayName);
  // };

  // // Helper function to normalize data point names for comparison
  // const normalizeDataPointName = (name: string): string => {
  //   // First try to find a matching standardized data point
  //   for (const category of DATA_CATEGORIES) {
  //     const dataPoint = category.dataPoints.find(dp => 
  //       dp.displayName === name || 
  //       dp.displayName.toLowerCase() === name.toLowerCase() ||
  //       dp.apiKey === name.toLowerCase().replace(/ /g, '_')
  //     );
  //     if (dataPoint) {
  //       return dataPoint.displayName;
  //     }
  //   }
  //   // If no standardized data point found, normalize as best we can
  //   return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  // };

  // Function to check if this data point has emergency access (for badge display)
  const hasEmergencyAccess = (): boolean => {
    if (!emergencyAccessData.expiresAt || !emergencyAccessData.accessGranted) {
      return false;
    }
    
    if (emergencyAccessData.isPrivacyOverride) {
      return false;
    }
    
    const emergencyPatientId = emergencyAccessData.patientId || parseInt(localStorage.getItem('currentPatientId') || '0', 10);
    if (emergencyPatientId !== currentPatientId) {
      return false;
    }
    
    const now = new Date();
    const expiresAt = new Date(emergencyAccessData.expiresAt);
    if (expiresAt.getTime() <= now.getTime()) {
      return false;
    }
    
    const dataTypeId = categoryToDataTypeId(category);
    
    // Check if this data type matches the emergency access type
    const hasCategoryAccess = dataTypeId === emergencyAccessData.dataTypeId;
    if (!hasCategoryAccess) {
      return false;
    }

    // Special case handling for our problem data points
    const titleLower = title.toLowerCase();
    
    // Handle Heart Rate vs Breathing Rate
    if (titleLower === 'heart rate') {
      const heartRateAccess = emergencyAccessData.dataPoints.some(dp => 
        dp === 'Heart Rate' || dp.toLowerCase() === 'heart rate'
      );
      
      return heartRateAccess;
    }
    
    if (titleLower === 'breathing rate') {
      const breathingRateAccess = emergencyAccessData.dataPoints.some(dp => 
        dp === 'Breathing Rate' || dp.toLowerCase() === 'breathing rate'
      );
      
      return breathingRateAccess;
    }
    
    // Handle Daily Steps
    if (titleLower === 'daily steps') {
      const dailyStepsAccess = emergencyAccessData.dataPoints.some(dp => {
        const dpLower = dp.toLowerCase();
        return dpLower === 'daily steps' || dpLower === 'activity' || dpLower === 'steps';
      });
      
      return dailyStepsAccess;
    }
    
    // Default case - check if this data point is in the emergency access list by exact name match
    const hasDataPointAccess = emergencyAccessData.dataPoints.some(dp => 
      dp === title || dp.toLowerCase() === titleLower
    );
    
    return hasDataPointAccess;
  };

  useEffect(() => {
    // Initialize timeRemaining regardless of hasEmergencyAccess
    // to ensure it's properly set when conditions change
    const updateTimer = () => {
      if (!emergencyAccessData.expiresAt) {
        setTimeRemaining(null);
        return;
      }
      
      const expiresAt = new Date(emergencyAccessData.expiresAt);
      const now = new Date();
      const timeRemainingMs = expiresAt.getTime() - now.getTime();
      
      if (timeRemainingMs <= 0) {
        setTimeRemaining(null);
        // Trigger a re-render of the parent component to refresh the data
        window.dispatchEvent(new CustomEvent('emergency-access-expired'));
        return;
      }

      // Calculate time remaining even if this specific data point doesn't have access
      // but the category does - we'll use hasEmergencyAccess() in renderEmergencyBadge
      setTimeRemaining({
        minutes: Math.floor(timeRemainingMs / 60000),
        seconds: Math.floor((timeRemainingMs % 60000) / 1000)
      });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [emergencyAccessData.expiresAt, emergencyAccessData.accessGranted, emergencyAccessData.dataPoints]);

  const getBgColor = () => {
    if (data === "Hidden by patient" && !hasEmergencyAccess()) {
      return 'bg-gray-100';
    }
    
    switch(category) {
      case 'Health Data': 
      case 'Health Status':
      case 'Health Information':
      case 'health': return 'bg-blue-50';
      case 'Safety Data': 
      case 'Safety Status':
      case 'safety': return 'bg-yellow-50';
      case 'Routine Data':
      case 'Daily Activities':
      case 'Daily Routine':
      case 'routine': return 'bg-indigo-50';
      case 'Communication Data':
      case 'Recent Communication':
      case 'communication': return 'bg-purple-50';
      default: return 'bg-gray-50';
    }
  };
  
  const getTextColor = () => {
    return data === "Hidden by patient" && !hasEmergencyAccess() ? 'text-gray-500 italic' : 'text-gray-900';
  };

  // Function to render emergency badge
  const renderEmergencyBadge = () => {
    if (!hasEmergencyAccess()) {
      return null;
    }
    
    // If we have emergency access but no timeRemaining (which shouldn't happen), 
    // show a fallback timer with 5 minutes
    const displayTimeRemaining = timeRemaining || { minutes: 5, seconds: 0 };
    
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-2 py-1 rounded text-xs flex items-center mb-2">
        <FaExclamationTriangle className="mr-1" />
        Emergency access ({displayTimeRemaining.minutes}m {displayTimeRemaining.seconds}s)
      </div>
    );
  };

  // Get the actual value to display
  const displayValue = hasEmergencyAccess() ? 
    // If we have emergency access, show the actual data
    (data === "Hidden by patient" ? "Hidden by patient" : data) 
    : (data === "Hidden by patient" ? "Hidden by patient" : data);

  return (
    <div className={`mb-3 p-3 rounded-lg ${getBgColor()}`}>
      {renderEmergencyBadge()}
      <div className="flex justify-between items-center">
        <h4 className="font-medium">{title}</h4>
        <div className={getTextColor()}>
          {displayValue}
        </div>
      </div>
    </div>
  );
};

// Add the CategoryMessage component definition
const CategoryMessage: React.FC<{ 
  onRequestAccess: (dataTypeId: number) => void;
  data: any;
}> = ({ 
  onRequestAccess,
  data
}) => {
  if (!data.__restrictionMessage) return null;
  
  return (
    <div className="mt-4 p-3 bg-gray-100 rounded-lg">
      <p className="text-gray-700">{data.__restrictionMessage}</p>
      
      {(data.__restrictionType === "explicit" || data.__restrictionType === "limited_approval") && (
        <button
          onClick={() => onRequestAccess(data.__dataTypeId)}
          className="mt-2 px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600 text-sm"
        >
          Request Access
        </button>
      )}
    </div>
  );
};
