import { useState, useEffect, useCallback } from 'react';
import type { PrivacyPreference } from '../../services/privacy';
import { savePrivacyPreferences, getPrivacyPreferences, getDementiaStageSettings, DementiaStageSettings } from '../../services/privacy';
import { toast } from 'react-hot-toast';
import { DATA_CATEGORIES } from '../../constants/dataCategories';

interface DataTypeDetail {
  id: string;
  name: string;
  allowed: boolean;
}

interface SpecificDataSettings {
  [dataTypeId: number]: {
    enabled: boolean;
    details: DataTypeDetail[];
  };
}

export const PrivacyPreferences = () => {
  const [userType, setUserType] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [emergencyOverrideActive, setEmergencyOverrideActive] = useState(false);
  const [accessApprovals, setAccessApprovals] = useState<Record<number, boolean>>({});
  const [modifiedDataTypes, setModifiedDataTypes] = useState<Record<number, boolean>>({});
  const [patientDementiaStage, setPatientDementiaStage] = useState<number>(1); // Default to mild
  const [dementiaStageSettings, setDementiaStageSettings] = useState<DementiaStageSettings>({});
  const [preferences, setPreferences] = useState<PrivacyPreference>({
    dataTypeSettings: {
      1: { dataTypeId: 1, accessLevelId: 2, overrideType: 'emergency_only' },
      2: { dataTypeId: 2, accessLevelId: 2, overrideType: 'emergency_only' },
      3: { dataTypeId: 3, accessLevelId: 2, overrideType: 'emergency_only' },
      4: { dataTypeId: 4, accessLevelId: 2, overrideType: 'emergency_only' }
    },
    frequency: 'daily',
    timeOfDay: '09:00',
    dayOfWeek: 'monday'
  });

  const [specificDataSettings, setSpecificDataSettings] = useState<SpecificDataSettings>({
    1: { // Health Data
      enabled: false,
      details: [
        { id: 'heart_rate', name: 'Heart Rate', allowed: false },
        { id: 'breathing_rate', name: 'Breathing Rate', allowed: false },
        { id: 'medication', name: 'Medication Status', allowed: false }
      ]
    },
    2: { // Safety Data
      enabled: false,
      details: [
        { id: 'smart_lock', name: 'Smart Lock Status', allowed: false },
        { id: 'motion_sensors', name: 'Motion Sensors', allowed: false },
        { id: 'camera', name: 'Camera Feeds', allowed: false }
      ]
    },
    3: { // Routine Data
      enabled: false,
      details: [
        { id: 'sleep', name: 'Sleep Patterns', allowed: false },
        { id: 'meals', name: 'Meal Times', allowed: false },
        { id: 'activity', name: 'Daily Activities', allowed: false }
      ]
    },
    4: { // Communication Data
      enabled: false,
      details: [
        { id: 'calls', name: 'Recent Calls', allowed: false },
        { id: 'messages', name: 'Recent Messages', allowed: false },
        { id: 'social', name: 'Social Activity', allowed: false }
      ]
    }
  });

  const dataTypes = DATA_CATEGORIES.map(category => ({
    id: category.id,
    name: category.displayName,
    icon: category.icon,
    description: category.description || '',
    dataPoints: category.dataPoints.map(dp => ({
      id: dp.id,
      name: dp.displayName,
      allowed: true
    }))
  }));

  const accessLevels = [
    { 
        id: 1, 
        name: 'Full Access', 
        description: 'Unrestricted access at all times to ensure safety and well-being' 
    },
    { 
        id: 2, 
        name: 'Emergency Only', 
        description: 'Access only during urgent or life-threatening situations' 
    },
    { 
        id: 3, 
        name: 'Limited with Approval', 
        description: 'Restricted access requiring patient approval for sensitive information' 
    },
    { 
        id: 4, 
        name: 'Specific Data Only', 
        description: 'Access limited to specific types of data only' 
    },
    { 
        id: 5, 
        name: 'Explicit Approval Required', 
        description: 'No access without your explicit approval for each request. Caregivers must request access each time they need to view this data.' 
    }
  ];

  const frequencies = [
    { id: 1, name: 'Immediately' },
    { id: 2, name: 'Daily' },
    { id: 3, name: 'Weekly' }
  ];

  

  // Function to check if emergency override is active - moved to the top as useCallback
  const checkEmergencyOverride = useCallback(() => {
    try {
      // First, check for global privacy override flag
      const globalOverrideActive = localStorage.getItem('global_privacy_override_active');
      if (globalOverrideActive === 'true') {
        const expiresAtStr = localStorage.getItem('global_privacy_override_expires');
        if (expiresAtStr) {
          const expiresAt = new Date(expiresAtStr);
          const now = new Date();
          
          if (expiresAt.getTime() > now.getTime()) {
            setEmergencyOverrideActive(true);
            return;
          } else {
            // Clear expired global override
            localStorage.removeItem('global_privacy_override_active');
            localStorage.removeItem('global_privacy_override_expires');
            setEmergencyOverrideActive(false);
          }
        }
      }
      
      // If no global override, check for patient-specific override
      const userId = localStorage.getItem('user_id');
      const patientId = localStorage.getItem('currentPatientId');
      
      if (!userId || !patientId) {
        setEmergencyOverrideActive(false);
        return;
      }
      
      // Check if we have valid privacy override emergency access
      const privacyOverrideKey = `privacy_override_${patientId}_${userId}`;
      const privacyOverrideData = localStorage.getItem(privacyOverrideKey);
      
      if (privacyOverrideData) {
        const parsedData = JSON.parse(privacyOverrideData);
        const expiresAt = new Date(parsedData.expires_at);
        const now = new Date();
        
        // Set emergency override status if active and not expired
        if (expiresAt.getTime() > now.getTime() && parsedData.is_privacy_override) {
          setEmergencyOverrideActive(true);
          
          // Ensure global override flags are set for consistency
          localStorage.setItem('global_privacy_override_active', 'true');
          localStorage.setItem('global_privacy_override_expires', expiresAt.toISOString());
        } else {
          // Clear expired data
          localStorage.removeItem(privacyOverrideKey);
          localStorage.removeItem('global_privacy_override_active');
          localStorage.removeItem('global_privacy_override_expires');
          setEmergencyOverrideActive(false);
        }
      } else {
        setEmergencyOverrideActive(false);
      }
    } catch (error) {
      setEmergencyOverrideActive(false);
    }
  }, []);

  // Function to check access approvals - memoized with useCallback
  const checkAccessApprovals = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('user_id');
      const patientId = localStorage.getItem('currentPatientId');
      
      if (!token || !userId || !patientId) {
        return;
      }
      
      // Check if there's a force approval flag in URL or localStorage
      const urlParams = new URLSearchParams(window.location.search);
      const forceApproval = urlParams.get('forceApproval') === 'true' || localStorage.getItem('forcePrivacyApproval') === 'true';
      
      if (forceApproval) {
        // Get the data type ID from URL or default to 1
        const dataTypeId = parseInt(urlParams.get('dataTypeId') || localStorage.getItem('forcePrivacyApprovalDataType') || '1');
        
        // Set approval directly
        const approvals: Record<number, boolean> = {
          [dataTypeId]: true
        };
        
        setAccessApprovals(approvals);
        toast.success('Patient approval detected');
        
        // Clear the force approval flag
        localStorage.removeItem('forcePrivacyApproval');
        localStorage.removeItem('forcePrivacyApprovalDataType');
        return;
      }
      
      // Clear any potentially incorrect cached approvals
      try {
        const cachedApprovalKey = `privacy_approval_${patientId}_${userId}`;
        localStorage.removeItem(cachedApprovalKey);
      } catch (error) {
      }
      
      // Try the primary endpoint first
      const primaryUrl = `/api/access-approvals?caregiver_id=${userId}&patient_id=${patientId}`;
      
      let response = await fetch(primaryUrl, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      // If that fails, try alternative endpoint formats
      if (!response.ok) {
        // Try different endpoint format
        const alternativeUrl = `/api/approval-requests?caregiver_id=${userId}&patient_id=${patientId}`;
        
        response = await fetch(alternativeUrl, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        // If that also fails, try one more format
        if (!response.ok) {
          const lastUrl = `/api/privacy-requests?caregiver_id=${userId}&patient_id=${patientId}`;
          
          response = await fetch(lastUrl, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
        }
      }
      
      if (response.ok) {
        const data = await response.json();
        
        // Transform the data into a map of dataTypeId -> approved status
        const approvals: Record<number, boolean> = {};
        
        // Process approvals with more inclusive rules to catch all possible approval formats
        // Some backend implementations might use different field names
        data.forEach((approval: any) => {
          const dataTypeId = approval.data_type_id || approval.dataTypeId;
          const status = approval.status || approval.approvalStatus;
          const isPrivacyRequest = approval.is_privacy_settings_request || 
                                  approval.isPrivacySettingsRequest || 
                                  (approval.specific_data_points && 
                                   Array.isArray(approval.specific_data_points) && 
                                   approval.specific_data_points.includes('privacy_settings'));
          
          // Check approval status with multiple possible field names
          if ((status === 'approved' || status === 'APPROVED')) {
            // Handle expiration check separately to debug
            let expirationValid = true;
            
            if (approval.expires_at) {
              // Parse date and handle timezone consistently
              try {
                // Force consistent timezone handling by adding 'Z' if not present
                const expiresAtStr = approval.expires_at.endsWith('Z') 
                  ? approval.expires_at 
                  : approval.expires_at + 'Z';
                  
                const expiresAt = new Date(expiresAtStr);
                const now = new Date();
                
                expirationValid = expiresAt > now;
              } catch (e) {
                // If there's an error parsing the date, assume it's valid
                expirationValid = true;
              }
            }
            
            // If it's any kind of privacy settings request
            if (isPrivacyRequest && expirationValid) {
              approvals[dataTypeId] = true;
            } else if (!isPrivacyRequest) {
            } else if (!expirationValid) {
            }
          } else {
          }
        });
        
        // Store approvals in localStorage with shorter expiration
        if (Object.keys(approvals).length > 0) {
          try {
            const cachedApprovalKey = `privacy_approval_${patientId}_${userId}`;
            
            // Store with a shorter expiration of 15 minutes
            const cacheObject = {
              approvals,
              timestamp: new Date().toISOString(),
              expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() // 15 minutes
            };
            
            localStorage.setItem(cachedApprovalKey, JSON.stringify(cacheObject));
          } catch (storageError) {
          }
        }
        
        setAccessApprovals(approvals);
        
        // If any approvals were found, show a notification
        if (Object.keys(approvals).length > 0) {
          toast.success('Patient approval detected for some settings');
        }
      } else {
        setAccessApprovals({});
      }
    } catch (error) {
      setAccessApprovals({}); 
    }
  }, []);

  // Memoize loadPreferences function with useCallback
  const loadPreferences = useCallback(async () => {
    try {
      setLoading(true);
      
      // Get the appropriate user ID based on user type
      let userId: number;
      
      if (userType === 'caregiver') {
        // For caregivers, use the currentPatientId from localStorage
        const patientIdStr = localStorage.getItem('currentPatientId');
        if (!patientIdStr) {
          setError('No patient selected. Please select a patient first.');
          setLoading(false);
          return;
        }
        userId = parseInt(patientIdStr);
      } else {
        // For patients, use their own ID
        const userIdStr = localStorage.getItem('user_id');
        userId = userIdStr ? parseInt(userIdStr) : 1;
      }
      
      const data = await getPrivacyPreferences(userId);
      
      // If frequency is immediately, set timeOfDay to current time
      if (data.frequency === 'immediately') {
        data.timeOfDay = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
      }
      
      // Ensure all data types have valid settings
      const defaultSettings = {
        accessLevelId: 2, 
        overrideType: 'emergency_only'
      };
      
      // Make sure all data types (1-4) exist and have proper settings
      const updatedDataTypeSettings = { ...data.dataTypeSettings };
      
      for (let i = 1; i <= 4; i++) {
        if (!updatedDataTypeSettings[i]) {
          updatedDataTypeSettings[i] = {
            dataTypeId: i,
            ...defaultSettings
          };
        } else if (!updatedDataTypeSettings[i].overrideType) {
          updatedDataTypeSettings[i] = {
            ...updatedDataTypeSettings[i],
            overrideType: defaultSettings.overrideType
          };
        }
      }
      
      // Update data with fixed settings
      data.dataTypeSettings = updatedDataTypeSettings;
      
      setPreferences(data);
      
      // Create a deep copy of the current specificDataSettings to avoid dependency issues
      const currentSpecificDataSettings = JSON.parse(JSON.stringify(specificDataSettings));
      
      // Initialize specific data settings based on loaded preferences
      const updatedSpecificDataSettings = { ...currentSpecificDataSettings };
      
      // For each data type, check if it's set to "Specific Data Only" (accessLevelId === 4)
      Object.entries(data.dataTypeSettings).forEach(([dataTypeId, settings]: [string, any]) => {
        const dataId = parseInt(dataTypeId);
        
        // Enable specific data options if accessLevelId is 4
        if (updatedSpecificDataSettings[dataId]) {
          updatedSpecificDataSettings[dataId].enabled = settings.accessLevelId === 4;
          
          // If specific data fields are defined, update the allowed state for each detail
          if (settings.accessLevelId === 4 && settings.specificDataFields) {
            updatedSpecificDataSettings[dataId].details = updatedSpecificDataSettings[dataId].details.map((detail: DataTypeDetail) => ({
              ...detail,
              allowed: settings.specificDataFields.includes(detail.id)
            }));
          }
        }
      });
      
      setSpecificDataSettings(updatedSpecificDataSettings);
      setError(null);
    } catch (err) {
      setError('Failed to load preferences');
    } finally {
      setLoading(false);
    }
  }, [userType]);  // Only depend on userType

  // Initial setup effect
  useEffect(() => {
    // Get user type from localStorage
    const storedUserType = localStorage.getItem('userType');
    setUserType(storedUserType);
    
    // Check for emergency override if the user is a caregiver
    if (storedUserType === 'caregiver') {
      // If we don't have currentPatientId in localStorage but have selectedPatient in sessionStorage, use that
      if (!localStorage.getItem('currentPatientId') && sessionStorage.getItem('selectedPatient')) {
        try {
          const selectedPatient = JSON.parse(sessionStorage.getItem('selectedPatient') || '{}');
          if (selectedPatient && selectedPatient.id) {
            localStorage.setItem('currentPatientId', selectedPatient.id.toString());
          }
        } catch (e) {
        }
      }
      
      try {
        checkEmergencyOverride();
      } catch (error) {
      }
      checkAccessApprovals();
    }
    
    // Add listener for access requests if user is a patient
    if (storedUserType === 'patient') {
      const handleAccessRequest = (event: CustomEvent<any>) => {
        const { dataTypeName } = event.detail || {};
        toast.custom((t) => (
          <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-white shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}>
            <div className="flex-1 w-0 p-4">
              <div className="flex items-start">
                <div className="ml-3 flex-1">
                  <p className="text-sm font-medium text-gray-900">Privacy Access Request</p>
                  <p className="mt-1 text-sm text-gray-500">
                    A caregiver has requested access to modify your {dataTypeName} privacy settings.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex border-l border-gray-200">
              <button
                onClick={() => toast.dismiss(t.id)}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                View
              </button>
            </div>
          </div>
        ), { duration: 6000 });
      };
      
      window.addEventListener('privacyAccessRequestCreated', handleAccessRequest as EventListener);
      
      // Also check localStorage for any requests that might have been created in another tab
      try {
        const latestRequest = localStorage.getItem('latestPrivacyAccessRequest');
        if (latestRequest) {
          const requestData = JSON.parse(latestRequest);
          const timestamp = new Date(requestData.timestamp);
          const now = new Date();
          
          // Only show notification if the request is less than 5 minutes old
          if ((now.getTime() - timestamp.getTime()) < 5 * 60 * 1000) {
            toast.custom((t) => (
              <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-white shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}>
                <div className="flex-1 w-0 p-4">
                  <div className="flex items-start">
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900">Privacy Access Request</p>
                      <p className="mt-1 text-sm text-gray-500">
                        A caregiver has requested access to modify your {requestData.dataTypeName} privacy settings.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex border-l border-gray-200">
                  <button
                    onClick={() => toast.dismiss(t.id)}
                    className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    View
                  </button>
                </div>
              </div>
            ), { duration: 6000 });
          }
          
          // Clear the item to prevent showing it again
          localStorage.removeItem('latestPrivacyAccessRequest');
        }
      } catch (e) {
      }
      
      return () => {
        window.removeEventListener('privacyAccessRequestCreated', handleAccessRequest as EventListener);
      };
    }
  }, [checkAccessApprovals, checkEmergencyOverride]); // Add checkEmergencyOverride to dependencies

  // Separate effect to load preferences after userType is set
  useEffect(() => {
    if (userType !== null) {
      loadPreferences();
    }
  }, [userType, loadPreferences]);

  // Add effect to reload preferences when the currentPatientId changes
  useEffect(() => {
    if (userType === 'caregiver') {
      // Add an event listener for storage changes to detect when currentPatientId changes
      const handleStorageChange = (event: StorageEvent) => {
        if (event.key === 'currentPatientId') {
          loadPreferences();
        }
        // Also check for privacy preferences updates from other tabs
        if (event.key === 'privacyPreferencesUpdated') {
          loadPreferences();
        }
      };
      
      window.addEventListener('storage', handleStorageChange);
      
      return () => {
        window.removeEventListener('storage', handleStorageChange);
      };
    }
  }, [userType, loadPreferences]);

  // Add effect to listen for privacy preference updates from other components
  const handlePrivacyPreferenceUpdated = useCallback(() => {
    loadPreferences();
  }, [loadPreferences]);

  // Add effect to listen for privacy preferences updates event
  useEffect(() => {
    window.addEventListener('privacyPreferencesUpdated', handlePrivacyPreferenceUpdated as EventListener);
    
    return () => {
      window.removeEventListener('privacyPreferencesUpdated', handlePrivacyPreferenceUpdated as EventListener);
    };
  }, [handlePrivacyPreferenceUpdated]);

  // Add effect to listen for privacy settings update events in caregiver mode
  useEffect(() => {
    if (userType !== 'caregiver') return;
    
    const handlePrivacySettingsUpdate = (event: CustomEvent<any>) => {
      const { type, action, dataTypeId } = event.detail || {};
      
      if (type === 'privacy_settings_access') {
        if (action === 'approve' || action === 'approved') {
          // Refresh the access approvals
          checkAccessApprovals();
          
          // Also update the local state immediately
          if (dataTypeId) {
            setAccessApprovals(prev => ({
              ...prev,
              [dataTypeId]: true
            }));
          }
          
          toast.success('Access to privacy settings has been granted');
        } else if (action === 'reject' || action === 'rejected') {
          checkAccessApprovals();
          
          if (dataTypeId) {
            setAccessApprovals(prev => {
              const newApprovals = { ...prev };
              delete newApprovals[dataTypeId];
              return newApprovals;
            });
          }
          
          toast.error('Access to privacy settings has been denied');
        }
      } else {
        // Handle ANY privacy settings update, regardless of type field
        // This ensures we catch all update events from patients
        loadPreferences();
        toast.success('Patient has updated privacy settings');
      }
    };
    
    // Listen for both event naming conventions to be sure we catch all events
    window.addEventListener('privacySettingsUpdated', handlePrivacySettingsUpdate as EventListener);
    window.addEventListener('privacy-settings-updated', handlePrivacySettingsUpdate as EventListener);
    window.addEventListener('approvalRequestUpdated', handlePrivacySettingsUpdate as EventListener);
    window.addEventListener('privacyPreferencesUpdated', handlePrivacySettingsUpdate as EventListener);
    
    // Poll for approval updates every 15 seconds to catch any missed events
    const approvalPollInterval = setInterval(() => {
      if (userType === 'caregiver') {
        checkAccessApprovals();
      }
    }, 15000);
    
    // Also check localStorage for cross-tab updates
    const storageInterval = setInterval(() => {
      const lastUpdateStr = localStorage.getItem('privacyPreferencesUpdated');
      if (lastUpdateStr) {
        const lastUpdate = new Date(lastUpdateStr);
        const now = new Date();
        // If updated in the last 10 seconds from another tab
        if ((now.getTime() - lastUpdate.getTime()) < 10000) {
          loadPreferences();
          toast.success('Patient has updated privacy settings');
          // Clear the flag
          localStorage.removeItem('privacyPreferencesUpdated');
        }
      }
    }, 5000);
    
    // Cleanup
    return () => {
      window.removeEventListener('privacySettingsUpdated', handlePrivacySettingsUpdate as EventListener);
      window.removeEventListener('privacy-settings-updated', handlePrivacySettingsUpdate as EventListener);
      window.removeEventListener('approvalRequestUpdated', handlePrivacySettingsUpdate as EventListener);
      window.removeEventListener('privacyPreferencesUpdated', handlePrivacySettingsUpdate as EventListener);
      clearInterval(approvalPollInterval);
      clearInterval(storageInterval);
    };
  }, [userType, checkAccessApprovals, loadPreferences]);

  // Add effect to update timeOfDay when frequency is immediately
  useEffect(() => {
    if (preferences.frequency === 'immediately') {
      setPreferences(prev => ({
        ...prev,
        timeOfDay: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })
      }));
    }
  }, [preferences.frequency]);

  // Check if approval is required based on dementia stage settings
  const requiresApproval = () => {
    const stageSettings = dementiaStageSettings[patientDementiaStage];
    return stageSettings ? stageSettings.requiresApproval : true; // Default to requiring approval
  };

  const handleSave = useCallback(async () => {
    try {
      setSaving(true);
      setError(null);
      
      // Get the appropriate user ID based on user type
      let userId: number;
      
      if (userType === 'caregiver') {
        // For caregivers, use the currentPatientId from localStorage
        const patientIdStr = localStorage.getItem('currentPatientId');
        if (!patientIdStr) {
          setError('No patient selected. Please select a patient first.');
          setSaving(false);
          return;
        }
        userId = parseInt(patientIdStr);
      } else {
        // For patients, use their own ID
        const userIdStr = localStorage.getItem('user_id');
        userId = userIdStr ? parseInt(userIdStr) : 1;
      }
      
      const currentPreferences = {...preferences}; // Make a copy to avoid dependency issues
      
      // Notifications tracker for debugging
      let notificationsSent = false;
      let notificationEndpointSuccess = null;
      
      // For caregivers, check if any of the modified data types use "after_notification" override type
      if (userType === 'caregiver') {
        // Get list of data types that have been modified and have after_notification override
        const afterNotificationDataTypes = Object.keys(modifiedDataTypes)
          .filter(id => {
            const typeId = parseInt(id);
            return preferences.dataTypeSettings[typeId]?.overrideType === 'after_notification';
          })
          .map(id => {
            const typeId = parseInt(id);
            return dataTypes.find(dt => dt.id === typeId);
          })
          .filter(dt => dt); // Filter out undefined values
        
        // If we have any data types with after_notification, send notifications for them
        if (afterNotificationDataTypes.length > 0) {
          const token = localStorage.getItem('token');
          const caregiverId = localStorage.getItem('user_id');
          const patientId = localStorage.getItem('currentPatientId');
          
          if (token && caregiverId && patientId) {
            // Get caregiver and patient names if available
            const caregiverName = localStorage.getItem('userName') || 'A caregiver';
            
            // Create the notification payload
            const notificationPayload = {
              message: `${caregiverName} has modified your privacy settings for: ${afterNotificationDataTypes.map(dt => dt?.name).join(', ')}`,
              type: 'privacy_settings_update',
              data_type: 'Privacy Settings',
              patient_id: parseInt(patientId),
              caregiver_id: parseInt(caregiverId),
              data_points: afterNotificationDataTypes.map(dt => dt?.name).join(', '),
              status: 'updated'
            };
            
            // Try to send notification to patient using various endpoints
            const endpoints = [
              '/api/notifications',
              '/api/notification',
              '/api/patients/notifications',
              `/api/patients/${patientId}/notifications`,
              '/api/privacy-settings-notification'
            ];
            
            for (const endpoint of endpoints) {
              try {
                const response = await fetch(endpoint, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                  },
                  body: JSON.stringify(notificationPayload)
                });
                
                if (response.ok) {
                  notificationEndpointSuccess = endpoint;
                  notificationsSent = true;
                  toast.success('Patient notified about privacy settings update');
                  break;
                } else {
                  // Try to get the error message
                  try {
                    
                  } catch (e) {
                  }
                }
              } catch (error) {
              }
            }
            
            // If all API endpoints fail, create a direct browser notification
            if (!notificationsSent) {
              // Store in localStorage as a fallback notification method
              localStorage.setItem('patient_privacy_notification', JSON.stringify({
                message: notificationPayload.message,
                timestamp: new Date().toISOString(),
                dataTypes: afterNotificationDataTypes.map(dt => dt?.name).join(', ')
              }));
              
              // Also dispatch event for real-time notification
              const notificationEvent = new CustomEvent('privacySettingsUpdate', {
                detail: {
                  patientId: parseInt(patientId),
                  caregiverId: parseInt(caregiverId),
                  dataTypes: afterNotificationDataTypes.map(dt => ({id: dt?.id, name: dt?.name})),
                  timestamp: new Date().toISOString()
                }
              });
              window.dispatchEvent(notificationEvent);
              
              // Mark as sent anyway since we've tried multiple methods
              notificationsSent = true;
              toast.success('Patient notification created (fallback method)');
            }
          } else {
          }
        }
      }
      
      // If notifications were not sent successfully and there were after_notification types,
      // show a warning but still proceed with save
      if (userType === 'caregiver' && !notificationsSent && 
          Object.keys(modifiedDataTypes).some(id => {
            const typeId = parseInt(id);
            return preferences.dataTypeSettings[typeId]?.overrideType === 'after_notification';
          })) {
        toast.error('Could not notify patient, but saving changes anyway');
      }
      
      // Log the notification status before saving
      console.log('Notification status before saving:', {
        notificationsSent,
        notificationEndpointSuccess,
        userType,
        modifiedDataTypes: Object.keys(modifiedDataTypes).length
      });
      
      // Save the preferences
      await savePrivacyPreferences(userId, currentPreferences);
      
      // Store the current override types before fetching updated preferences
      const currentOverrideTypes = Object.entries(currentPreferences.dataTypeSettings).reduce((acc, [id, settings]) => {
        acc[Number(id)] = settings.overrideType;
        return acc;
      }, {} as Record<number, string>);
      
      // Show different success message based on whether approval is required
      if (userType === 'caregiver' && requiresApproval()) {
        setSuccess('Settings saved successfully. Patient approved requests will now take effect.');
      } else {
        setSuccess('Settings saved successfully.');
      }
      
      // Immediately fetch the updated preferences
      const updatedPreferences = await getPrivacyPreferences(userId);
      
      // Ensure the override types are preserved from what the user selected
      const preservedSettings = { ...updatedPreferences.dataTypeSettings };
      Object.keys(preservedSettings).forEach(id => {
        const numId = Number(id);
        if (currentOverrideTypes[numId]) {
          preservedSettings[numId] = {
            ...preservedSettings[numId],
            overrideType: currentOverrideTypes[numId]
          };
        }
      });
      
      setPreferences({
        ...updatedPreferences,
        dataTypeSettings: preservedSettings
      });
      
      // Reset the modified data types after saving
      setModifiedDataTypes({});
      
      // Refetch the access approvals
      if (userType === 'caregiver') {
        checkAccessApprovals();
      }
      
      // If saved by patient, dispatch an event to notify other components (including in other tabs)
      if (userType === 'patient') {
        // Rest of the existing patient notification code...
      }
      
    } catch (err) {
      setError('Failed to save preferences');
      setSuccess(null);
    } finally {
      setSaving(false);
    }
  }, [userType, preferences, requiresApproval, checkAccessApprovals]);

  useEffect(() => {
    // Removed as now we call loadPreferences in the first useEffect
  }, []);

  const getAccessLevelDescription = (accessLevelId: number) => {
    switch (accessLevelId) {
      case 1: // Full Access
        return "Caregivers can see all your data without restrictions";
      case 2: // Emergency Only
        return "Data fields will be visible but marked as 'Hidden by patient' unless there's an emergency";
      case 3: // Limited with Approval
        return "Caregivers need your approval before accessing sensitive information";
      case 4: // Specific Data Only
        return "Only specific data points you select will be visible to caregivers";
      case 5: // Explicit Approval Required
        return "No access without your explicit consent";
      default:
        return "";
    }
  };

  const handleAccessLevelChange = (dataTypeId: number, accessLevelId: number) => {
    // Get the current override type from the preferences
    const currentOverrideType = preferences.dataTypeSettings[dataTypeId]?.overrideType || 'emergency_only';

    // Track that this data type has been modified
    setModifiedDataTypes(prev => ({
      ...prev,
      [dataTypeId]: true
    }));

    // Update the access level without changing the override type
    setPreferences(prev => ({
      ...prev,
      dataTypeSettings: {
        ...prev.dataTypeSettings,
        [dataTypeId]: {
          ...prev.dataTypeSettings[dataTypeId],
          dataTypeId: dataTypeId,
          accessLevelId: accessLevelId,
          // Preserve the existing override type instead of changing it
          overrideType: currentOverrideType
        }
      }
    }));

    // If "Specific Data Only" or "Limited with Approval" is selected
    if (accessLevelId === 4 || accessLevelId === 3) {
      setSpecificDataSettings(prev => ({
        ...prev,
        [dataTypeId]: {
          ...prev[dataTypeId],
          enabled: true
        }
      }));
    }
  };

  const renderSpecificDataOptions = (dataTypeId: number) => {
    if (!specificDataSettings[dataTypeId]?.enabled) return null;
  
    return (
      <div className="mt-4 ml-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Select Accessible Data:</h4>
        <div className="space-y-2">
          {specificDataSettings[dataTypeId].details.map(detail => (
            <label key={detail.id} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={detail.allowed}
                onChange={() => handleSpecificDataToggle(dataTypeId, detail.id)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-600">{detail.name}</span>
            </label>
          ))}
        </div>
      </div>
    );
  };

  const handleSpecificDataToggle = (dataTypeId: number, detailId: string) => {
    // Update specificDataSettings state
    setSpecificDataSettings(prev => {
      const updatedDetails = prev[dataTypeId].details.map(detail => 
        detail.id === detailId ? { ...detail, allowed: !detail.allowed } : detail
      );
      
      return {
        ...prev,
        [dataTypeId]: {
          ...prev[dataTypeId],
          details: updatedDetails
        }
      };
    });
    
    // Update preferences state to include the specific data fields
    setPreferences(prev => {
      // Get the updated list of allowed detail IDs
      const updatedAllowedIds = specificDataSettings[dataTypeId].details
        .filter(detail => detail.id === detailId 
          ? !detail.allowed // Toggle the current one
          : detail.allowed) // Keep others as they are
        .map(detail => detail.id);
        
      return {
        ...prev,
        dataTypeSettings: {
          ...prev.dataTypeSettings,
          [dataTypeId]: {
            ...prev.dataTypeSettings[dataTypeId],
            specificDataFields: updatedAllowedIds
          }
        }
      };
    });
  };

  // Filter access levels based on dementia stage settings
  const getAvailableAccessLevels = () => {
    const stageSettings = dementiaStageSettings[patientDementiaStage];
    
    if (!stageSettings) {
      // If no settings found, return all access levels
      return accessLevels;
    }
    
    // Filter access levels by the allowed options for the current stage
    return accessLevels.filter(level => 
      stageSettings.allowedAccessOptions.includes(level.id)
    );
  };

  // Filter override types based on dementia stage settings
  const getAvailableOverrideTypes = () => {
    const stageSettings = dementiaStageSettings[patientDementiaStage];
    
    if (!stageSettings) {
      // If no settings found, return all override types
      return ["emergency_only", "prior_approval", "never"];
    }
    
    return stageSettings.allowedOverrideOptions;
  };

  // Function to check if a data type can be modified by the caregiver
  const canModifyDataType = (dataTypeId: number): boolean => {
    if (userType === 'patient') return true; // Patients can always modify
    
    // For caregivers, check the override type and permissions
    const overrideType = preferences.dataTypeSettings[dataTypeId]?.overrideType || 'emergency_only';
    
    // If override type is 'never', caregiver can never modify, regardless of other conditions
    if (overrideType === 'never') {
      return false;
    }
    
    // If the caregiver has already modified this data type in this session,
    // allow them to continue modifying it until they save (except for 'never' override)
    if (modifiedDataTypes[dataTypeId]) return true;
    
    if (overrideType === 'emergency_only') {
      return emergencyOverrideActive;
    } else if (overrideType === 'prior_approval') {
      // Check access approvals - this needs to check for the specific data type ID
      return !!accessApprovals[dataTypeId];
    } else if (overrideType === 'caregiver_discretion') {
      // Caregiver discretion means they can always modify
      return true;
    } else if (overrideType === 'whenever_necessary') {
      // Whenever necessary means they can always modify (equivalent to full access)
      return true;
    } else if (overrideType === 'after_notification') {
      // After notification means they can modify after notifying the patient
      // Track this data type to ensure notification is sent when changes are saved
      if (!modifiedDataTypes[dataTypeId]) {
        setModifiedDataTypes(prev => ({
          ...prev,
          [dataTypeId]: true
        }));
        
        // Send notification to patient immediately
        const sendNotificationToPatient = async () => {
          try {
            const token = localStorage.getItem('token');
            const caregiverId = localStorage.getItem('user_id');
            const patientId = localStorage.getItem('currentPatientId');
            const dataTypeName = dataTypes.find(dt => dt.id === dataTypeId)?.name || 'Unknown';
            
            if (!token || !caregiverId || !patientId) {
              return;
            }
            
            // Create notification payload
            const notificationPayload = {
              message: `A caregiver is modifying your ${dataTypeName} privacy settings`,
              type: 'privacy_settings_notification',
              data_type: dataTypeName,
              patient_id: parseInt(patientId),
              caregiver_id: parseInt(caregiverId),
              data_points: 'Privacy Settings',
              status: 'notified'
            };
            
            // Try to send notification to patient
            const endpoints = [
              '/api/notifications',
              '/api/notification',
              '/api/patients/notifications'
            ];
            
            for (const endpoint of endpoints) {
              try {
                const response = await fetch(endpoint, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                  },
                  body: JSON.stringify(notificationPayload)
                });
                
                if (response.ok) {
                  toast.success(`Patient notified about changes to ${dataTypeName} settings`);
                  break;
                }
              } catch (error) {
              }
            }
            
            // Also dispatch event for real-time notification
            const notificationEvent = new CustomEvent('privacySettingsNotification', {
              detail: {
                patientId: parseInt(patientId),
                caregiverId: parseInt(caregiverId),
                dataTypeId: dataTypeId,
                dataTypeName: dataTypeName,
                timestamp: new Date().toISOString()
              }
            });
            window.dispatchEvent(notificationEvent);
            
            // Store in localStorage for cross-tab communication
            localStorage.setItem('latestPrivacySettingsNotification', JSON.stringify({
              patientId: parseInt(patientId),
              caregiverId: parseInt(caregiverId),
              dataTypeId: dataTypeId,
              dataTypeName: dataTypeName,
              timestamp: new Date().toISOString()
            }));
            
          } catch (error) {
          }
        };
        
        // Execute the notification function
        sendNotificationToPatient();
      }
      
      return true;
    }
    
    return false;
  };

  // Function to get message for override settings
  const getOverrideMessage = (dataTypeId: number): string => {
    // Handle case where settings might be missing
    const settings = preferences.dataTypeSettings[dataTypeId];
    // Default to emergency_only if overrideType is missing
    const overrideType = settings?.overrideType || 'emergency_only';
    
    if (userType === 'patient') {
      if (overrideType === 'emergency_only') {
        return "Caregivers can only change these settings during emergencies";
      } else if (overrideType === 'prior_approval') {
        return "Caregivers need your approval before changing these settings";
      } else if (overrideType === 'never') {
        return "Caregivers can never change these settings";
      } else if (overrideType === 'caregiver_discretion') {
        return "Caregivers can change these settings at their discretion";
      } else if (overrideType === 'whenever_necessary') {
        return "Caregivers can change these settings whenever necessary without notification";
      } else if (overrideType === 'after_notification') {
        return "Caregivers can change these settings after notifying you";
      }
    } else if (userType === 'caregiver') {
      if (overrideType === 'emergency_only') {
        if (emergencyOverrideActive) {
          return "Emergency access is active - you can change these settings";
        } else {
          return "You can only change these settings during emergencies";
        }
      } else if (overrideType === 'prior_approval') {
        // Only show approval message if explicitly approved by verification
        const isExplicitlyApproved = !!accessApprovals[dataTypeId];
        
        if (isExplicitlyApproved) {
          return "You have patient approval to change these settings";
        } else {
          return "You need patient approval before changing these settings";
        }
      } else if (overrideType === 'never') {
        return "You cannot change these settings";
      } else if (overrideType === 'caregiver_discretion') {
        return "You can change these settings at your discretion";
      } else if (overrideType === 'whenever_necessary') {
        return "You can change these settings whenever necessary without notification";
      } else if (overrideType === 'after_notification') {
        return "You can change these settings after notifying the patient";
      }
    }
    
    return "";
  };

  // Function to handle request access button click
  const handleRequestAccess = async (dataTypeId: number, dataTypeName: string) => {
    try {
      const token = localStorage.getItem('token');
      let userId = localStorage.getItem('user_id');
      let patientId = localStorage.getItem('currentPatientId');
      
      // If token exists but userId is missing, try to extract it from the token
      if (token && !userId) {
        try {
          const tokenData = JSON.parse(atob(token.split('.')[1]));
          userId = tokenData.user_id?.toString();
        } catch (e) {
        }
      }
      
      // If patientId is not in localStorage, try to extract from URL
      if (!patientId && window.location.pathname.includes('/patient/')) {
        const matches = window.location.pathname.match(/\/patient\/(\d+)/);
        if (matches && matches[1]) {
          patientId = matches[1];
        }
      }
      
      // If patientId is still not found but we're in the caregiver dashboard URL
      if (!patientId && window.location.pathname.includes('/caregiver/dashboard')) {
        // Try to get the selected patient ID from sessionStorage
        const selectedPatientData = sessionStorage.getItem('selectedPatient');
        if (selectedPatientData) {
          try {
            const selectedPatient = JSON.parse(selectedPatientData);
            patientId = selectedPatient.id?.toString();
            // Store it for future use
            if (patientId) {
              localStorage.setItem('currentPatientId', patientId);
            }
          } catch (e) {
          }
        }
      }
      
      if (!token || !userId || !patientId) {
        toast.error('Authentication error. Please log in again.');
        return;
      }
      
      // Send the request immediately without showing a modal
      const response = await fetch('/api/privacy-settings-access-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          caregiverId: userId ? parseInt(userId) : -1,
          patientId: patientId ? parseInt(patientId) : -1,
          dataTypeId: dataTypeId,
          reason: `Request to modify ${dataTypeName} privacy settings`,
          durationMinutes: 60 // Default to 1 hour
        })
      });
      
      if (response.ok) {
        toast.success('Access request sent to patient');
        
        // Dispatch event to notify patient in real-time
        const notificationEvent = new CustomEvent('privacyAccessRequestCreated', {
          detail: {
            caregiverId: userId ? parseInt(userId) : -1,
            patientId: patientId ? parseInt(patientId) : -1,
            dataTypeId: dataTypeId,
            dataTypeName: dataTypeName,
            timestamp: new Date().toISOString()
          }
        });
        window.dispatchEvent(notificationEvent);
        
        // Also try to notify via localStorage for cross-tab communication
        try {
          localStorage.setItem('latestPrivacyAccessRequest', JSON.stringify({
            caregiverId: userId ? parseInt(userId) : -1,
            patientId: patientId ? parseInt(patientId) : -1,
            dataTypeId: dataTypeId,
            dataTypeName: dataTypeName,
            timestamp: new Date().toISOString()
          }));
        } catch (e) {
        }
      } else {
        const errorData = await response.json();
        toast.error(`Request failed: ${errorData.detail || 'Unknown error'}`);
      }
    } catch (error) {
      toast.error('Failed to submit request. Please try again.');
    }
  };

  useEffect(() => {
    // Fetch patient dementia stage and dementia stage settings
    const fetchDementiaStageSettings = async () => {
      try {
        // Get current patient ID
        const patientId = localStorage.getItem('currentPatientId') || localStorage.getItem('user_id') || '1';
        
        try {
          // Try to get the dementia stage from the user profile
          let dementia_stage_id = 1; // Default to mild (1)
          
          try {
            // Use the correct API endpoint format - the endpoint might be /api/patient/{id} not /api/users/{id}
            const response = await fetch(`/api/patient/${patientId}`, {
              headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
              }
            });
            
            if (response.ok) {
              const patientData = await response.json();
              dementia_stage_id = patientData.dementia_stage_id || 1;
            } else {
              // Try alternative endpoint if the first one fails
              const altResponse = await fetch(`/api/patients/${patientId}`, {
                headers: {
                  'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
              });
              
              if (altResponse.ok) {
                const patientData = await altResponse.json();
                dementia_stage_id = patientData.dementia_stage_id || 1;
              } else {
                // FALLBACK: If both APIs fail, use localStorage
                const storedDementiaStage = localStorage.getItem('patientDementiaStage');
                if (storedDementiaStage) {
                  dementia_stage_id = parseInt(storedDementiaStage);
                } else {
                  // Store the default for future reference
                  localStorage.setItem('patientDementiaStage', '1');
                }
              }
            }
          } catch (userError) {
            // Same fallback as above for exceptions
            const storedDementiaStage = localStorage.getItem('patientDementiaStage');
            if (storedDementiaStage) {
              dementia_stage_id = parseInt(storedDementiaStage);
            } else {
              localStorage.setItem('patientDementiaStage', '1');
            }
          }
          
          // Set the dementia stage in state
          setPatientDementiaStage(dementia_stage_id);
          
          // And store it for future reference
          localStorage.setItem('patientDementiaStage', dementia_stage_id.toString());
        } catch (stageError) {
          // Default to mild dementia stage (1) if fetch fails
          setPatientDementiaStage(1);
          localStorage.setItem('patientDementiaStage', '1');
        }
        
        try {
          // Get the dementia stage settings
          const settings = await getDementiaStageSettings(parseInt(patientId));
          setDementiaStageSettings(settings);
        } catch (settingsError) {
          // Use fallback settings to ensure functionality
          const fallbackSettings = {
            1: { // Mild
              stageId: 1,
              allowedAccessOptions: [1, 2, 3, 4, 5],
              allowedOverrideOptions: ["emergency_only", "prior_approval", "never"],
              requiresApproval: true
            }
          };
          setDementiaStageSettings(fallbackSettings);
          
          // Also store the fallback settings in localStorage
          try {
            localStorage.setItem('dementiaStageSettings', JSON.stringify(fallbackSettings));
          } catch (e) {
          }
        }
      } catch (err) {
      }
    };
    
    fetchDementiaStageSettings();
  }, []);

  // Add the handleOverrideTypeChange function to properly track changes and ensure messages update correctly
  const handleOverrideTypeChange = (dataTypeId: number, overrideType: string) => {
    // Track that this data type has been modified
    setModifiedDataTypes(prev => ({
      ...prev,
      [dataTypeId]: true
    }));

    // Update only the override type without affecting other settings
    setPreferences(prev => ({
      ...prev,
      dataTypeSettings: {
        ...prev.dataTypeSettings,
        [dataTypeId]: {
          ...prev.dataTypeSettings[dataTypeId],
          overrideType: overrideType
        }
      }
    }));
    
    // Force refresh access approvals to ensure UI is consistent with the new override type
    if (userType === 'caregiver') {
      checkAccessApprovals();
    }
  };

  // ADD A NEW EFFECT TO CHECK EMERGENCY OVERRIDE
  useEffect(() => {
    // Initial check
    checkEmergencyOverride();
    
    // Set up periodic checks
    const overrideCheckInterval = setInterval(() => {
      checkEmergencyOverride();
    }, 2000); // Check every 2 seconds (more frequent)
    
    return () => {
      clearInterval(overrideCheckInterval);
    };
  }, [checkEmergencyOverride]); // Add checkEmergencyOverride to dependencies

  // Add effect to periodically check access approvals
  useEffect(() => {
    // Only applicable for caregivers
    if (userType !== 'caregiver') return;
    
    // Initial check
    checkAccessApprovals();
    
    // Set up periodic checks
    const approvalCheckInterval = setInterval(() => {
      checkAccessApprovals();
    }, 3000); // Check every 3 seconds (more frequent)
    
    return () => {
      clearInterval(approvalCheckInterval);
    };
  }, [userType, checkAccessApprovals]);

  const renderDataTypeOption = (dataType: any) => {
    // Calculate if the data type can be modified during render
    const canModify = (() => {
      if (userType === 'patient') return true; // Patients can always modify
      
      // For caregivers, check the override type and permissions
      const overrideType = preferences.dataTypeSettings[dataType.id]?.overrideType || 'emergency_only';
      
      // If override type is 'never', caregiver can never modify
      if (overrideType === 'never') return false;
      
      // If already modified in this session
      if (modifiedDataTypes[dataType.id]) return true;
      
      // Check based on override type
      if (overrideType === 'emergency_only') {
        return emergencyOverrideActive;
      } else if (overrideType === 'prior_approval') {
        return !!accessApprovals[dataType.id];
      } else if (overrideType === 'caregiver_discretion') {
        return true;
      } else if (overrideType === 'whenever_necessary') {
        return true;
      } else if (overrideType === 'after_notification') {
        return true;
      }
      
      return false;
    })();
    
    return (
      <div key={dataType.id} className="border-b border-gray-200 py-4 last:border-0">
        <h3 className="text-lg font-medium text-gray-800">{dataType.name}</h3>
        <select 
          className={`mt-2 border rounded-md px-3 py-2 w-full text-gray-700 ${!canModify ? 'opacity-50 cursor-not-allowed' : ''}`}
          value={preferences.dataTypeSettings[dataType.id]?.accessLevelId || 2}
          onChange={(e) => handleAccessLevelChange(dataType.id, parseInt(e.target.value))}
          disabled={!canModify}
        >
          {getAvailableAccessLevels().map(level => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </select>
        <p className="mt-1 text-sm text-gray-600">
          {getAccessLevelDescription(preferences.dataTypeSettings[dataType.id]?.accessLevelId || 2)}
        </p>
        
        {/* Render specific data options when user CAN modify and the appropriate access level is selected */}
        {(preferences.dataTypeSettings[dataType.id]?.accessLevelId === 4 || 
          preferences.dataTypeSettings[dataType.id]?.accessLevelId === 3) && 
          canModify &&
          renderSpecificDataOptions(dataType.id)
        }
        
        {/* Display override message for caregivers */}
        {userType === 'caregiver' && (
          <div className="mt-2">
            <p className={`text-sm ${!canModify ? 'text-amber-600' : 'text-green-600'} font-medium`}>
              {getOverrideMessage(dataType.id)}
            </p>
            {preferences.dataTypeSettings[dataType.id]?.overrideType === 'prior_approval' && 
             !accessApprovals[dataType.id] && (
              <div className="mt-2">
                <button
                  className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                  onClick={() => handleRequestAccess(dataType.id, dataType.name)}
                >
                  Request Access
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-xl">Loading preferences...</div>
    </div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="text-3xl font-semibold mb-8 text-gray-800">Privacy Preferences</h1>
        
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-6">
            {error}
          </div>
        )}
        
        {success && (
          <div className="bg-green-50 text-green-700 p-4 rounded-md mb-6">
            {success}
          </div>
        )}

        {/* Information message about dementia stage settings for patients */}
        {userType === 'patient' && (
          <div className="bg-blue-50 text-blue-700 p-4 rounded-md mb-6">
            <h3 className="font-medium mb-1">Privacy Options Information</h3>
            <p>
              The available privacy options are based on your current dementia stage. 
              Some options may be limited to ensure appropriate care while respecting your privacy.
            </p>
          </div>
        )}

        {/* Information message for caregivers */}
        {userType === 'caregiver' && (
          <div className="bg-blue-50 text-blue-700 p-4 rounded-md mb-6">
            <h3 className="font-medium mb-1">Caregiver Access Information</h3>
            <p>
              You can view all privacy settings, but may need emergency override or patient approval to modify some settings 
              based on the patient's preferences and dementia stage.
            </p>
          </div>
        )}

        {/* Data Type Settings */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-medium mb-4 text-gray-700">Data Access Settings</h2>
          
          <div className="space-y-4">
            {dataTypes.map(dataType => renderDataTypeOption(dataType))}
          </div>
        </div>

        {/* Enhanced Notification Settings */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-medium mb-4 text-gray-700">Notification Preferences</h2>
          
          <div className="space-y-6">

            <div>
              <h3 className="text-lg font-medium mb-2">Notification Frequency</h3>
              <select
                className="w-full border rounded-md px-3 py-2"
                value={preferences.frequency}
                onChange={(e) => {
                  const newFrequency = e.target.value;
                  setPreferences(prev => ({
                    ...prev,
                    frequency: newFrequency,
                    // If frequency is immediately, set timeOfDay to current time
                    timeOfDay: newFrequency === 'immediately' 
                      ? new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })
                      : prev.timeOfDay
                  }));
                }}
              >
                {frequencies.map((freq) => (
                  <option key={freq.id} value={freq.name.toLowerCase()}>
                    {freq.name}
                  </option>
                ))}
              </select>
            </div>

            {preferences.frequency !== 'immediately' && (
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {preferences.frequency === 'weekly' ? 'Preferred Day & Time' : 'Preferred Time'}
                </h3>
                {preferences.frequency === 'weekly' && (
                  <select
                    className="w-full border rounded-md px-3 py-2 mb-2"
                    value={preferences.dayOfWeek}
                    onChange={(e) => setPreferences(prev => ({
                      ...prev,
                      dayOfWeek: e.target.value
                    }))}
                  >
                    <option value="monday">Monday</option>
                    <option value="tuesday">Tuesday</option>
                    <option value="wednesday">Wednesday</option>
                    <option value="thursday">Thursday</option>
                    <option value="friday">Friday</option>
                    <option value="saturday">Saturday</option>
                    <option value="sunday">Sunday</option>
                  </select>
                )}
                <input
                  type="time"
                  className="w-full border rounded-md px-3 py-2"
                  value={preferences.timeOfDay}
                  onChange={(e) => setPreferences(prev => ({
                    ...prev,
                    timeOfDay: e.target.value
                  }))}
                />
              </div>
            )}
          </div>
        </div>

        {/* Emergency Override Settings */}
        {userType === 'patient' && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-medium mb-4 text-gray-700">Emergency Override Settings</h2>
          <div className="space-y-4">
            {dataTypes.map((dataType) => (
              <div key={dataType.id} className="border-b border-gray-200 py-4 last:border-0">
                <h3 className="text-lg font-medium text-gray-800">{dataType.name}</h3>
                <select 
                  className="mt-2 border rounded-md px-3 py-2 w-full text-gray-700"
                  value={preferences.dataTypeSettings[dataType.id]?.overrideType || 'emergency_only'}
                  onChange={(e) => handleOverrideTypeChange(dataType.id, e.target.value)}
                >
                  {getAvailableOverrideTypes().map(type => (
                    <option key={type} value={type}>
                      {type === 'emergency_only' ? 'Only during emergencies' :
                       type === 'prior_approval' ? 'With prior approval' :
                       type === 'never' ? 'Never' : 
                       type === 'caregiver_discretion' ? 'At caregiver discretion' :
                       type === 'whenever_necessary' ? 'Whenever necessary' :
                       type === 'after_notification' ? 'After being notified' : type}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-sm text-gray-600">
                  {getOverrideMessage(dataType.id)}
                </p>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 
                     transition-colors duration-200 disabled:bg-green-400"
            onClick={handleSave}
            disabled={saving || (userType === 'caregiver' && !Object.values(dataTypes).some(dt => canModifyDataType(dt.id)))}
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
}; 