import React, { useState, useEffect } from 'react';
import { FaCog, FaTimes } from 'react-icons/fa';
import { toast } from 'react-hot-toast';

interface DementiaStage {
  id: number;
  name: string;
  description: string;
}

interface AccessOption {
  id: number;
  name: string;
}

interface OverrideOption {
  id: string;
  name: string;
}

interface StageSettings {
  stageId: number;
  allowedAccessOptions: number[];
  allowedOverrideOptions: string[];
  requiresApproval: boolean;
}

export interface DementiaStageSettings {
  [stageId: number]: StageSettings;
}

interface DementiaStageSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number | null;
  patientName: string;
}

export const DementiaStageSettingsModal: React.FC<DementiaStageSettingsModalProps> = ({
  isOpen,
  onClose,
  patientId,
  patientName
}) => {
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentDementiaStage, setCurrentDementiaStage] = useState<number | null>(null);
  const [currentStageName, setCurrentStageName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  
  const dementiaStages = useState<DementiaStage[]>([
    { id: 1, name: "Mild", description: "Very mild cognitive impairment" },
    { id: 2, name: "Early", description: "Mild cognitive impairment" },
    { id: 3, name: "Moderate", description: "Moderate cognitive impairment" },
    { id: 4, name: "Moderate-Late", description: "Moderate-late cognitive impairment" },
    { id: 5, name: "Late", description: "Late cognitive impairment" }
  ])[0];
  
  const accessOptions = useState<AccessOption[]>([
    { id: 1, name: "Full Access" },
    { id: 2, name: "Emergency Only" },
    { id: 3, name: "Limited with Approval" },
    { id: 4, name: "Specific Data Only" },
    { id: 5, name: "Explicit Approval Required" }
  ])[0];
  
  const overrideOptions = useState<OverrideOption[]>([
    { id: "emergency_only", name: "Emergency Only" },
    { id: "prior_approval", name: "Prior Approval" },
    { id: "never", name: "Never" },
    { id: "whenever_necessary", name: "Whenever necessary" },
    { id: "after_notification", name: "After being notified" }
  ])[0];
  
  const [stageSettings, setStageSettings] = useState<DementiaStageSettings>({
    1: {
      stageId: 1,
      allowedAccessOptions: [1, 2, 3, 4, 5],
      allowedOverrideOptions: ["emergency_only", "prior_approval", "never", "whenever_necessary", "after_notification"],
      requiresApproval: true
    },
    2: {
      stageId: 2,
      allowedAccessOptions: [1, 2, 3, 4, 5],
      allowedOverrideOptions: ["emergency_only", "prior_approval", "never", "whenever_necessary", "after_notification"],
      requiresApproval: true
    },
    3: {
      stageId: 3,
      allowedAccessOptions: [1, 2, 3, 4],
      allowedOverrideOptions: ["emergency_only", "prior_approval", "whenever_necessary", "after_notification"],
      requiresApproval: true
    },
    4: {
      stageId: 4,
      allowedAccessOptions: [1, 2, 3],
      allowedOverrideOptions: ["emergency_only", "whenever_necessary"],
      requiresApproval: false
    },
    5: {
      stageId: 5,
      allowedAccessOptions: [1, 2],
      allowedOverrideOptions: ["emergency_only", "whenever_necessary"],
      requiresApproval: false
    }
  });
  
  useEffect(() => {
    if (isOpen && patientId) {
      fetchSettings();
    }
  }, [isOpen, patientId]);
  
  const fetchSettings = async () => {
    if (!patientId) return;
    
    setLoading(true);
    console.log('Fetching dementia stage settings');
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Not authenticated');
      }
      
      const response = await fetch(`/api/patients/${patientId}/dementia-stage-settings`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch settings: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Received settings from API:', data);
      
      if (data.settings) {
        const defaultSettings = JSON.parse(JSON.stringify(stageSettings));
        const mergedSettings = { ...defaultSettings };
        
        Object.keys(data.settings).forEach(stageIdStr => {
          const stageId = parseInt(stageIdStr);
          const apiStageSettings = data.settings[stageId];
          const defaultStageSettings = defaultSettings[stageId];
          
          if (apiStageSettings && defaultStageSettings) {
            const allOverrideOptions = [
              ...new Set([
                ...apiStageSettings.allowedOverrideOptions || [],
                ...defaultStageSettings.allowedOverrideOptions || []
              ])
            ];
            
            mergedSettings[stageId] = {
              ...apiStageSettings,
              allowedOverrideOptions: allOverrideOptions
            };
            
            console.log(`Stage ${stageId} override options:`, allOverrideOptions);
          }
        });
        
        console.log('Merged settings:', mergedSettings);
        
        setStageSettings(mergedSettings);
      } else {
        console.warn('Received data without settings property, using defaults');
      }
      
      setCurrentDementiaStage(data.currentStage || 1);
      setCurrentStageName(data.stageName || 'Mild');
      
    } catch (error) {
      console.error('Error fetching settings:', error);
      toast.error('Failed to load settings, using defaults');
    } finally {
      setLoading(false);
    }
  };
  
  const handleStartEditing = () => {
    setEditing(true);
  };
  
  const toggleAccessOption = (stageId: number, optionId: number) => {
    setStageSettings(prev => {
      const currentSettings = { ...prev[stageId] };
      const allowedOptions = [...currentSettings.allowedAccessOptions];
      
      if (allowedOptions.includes(optionId)) {
        const index = allowedOptions.indexOf(optionId);
        allowedOptions.splice(index, 1);
      } else {
        allowedOptions.push(optionId);
      }
      
      return {
        ...prev,
        [stageId]: {
          ...currentSettings,
          allowedAccessOptions: allowedOptions
        }
      };
    });
  };
  
  const toggleOverrideOption = (stageId: number, optionId: string) => {
    setStageSettings(prev => {
      const currentSettings = { ...prev[stageId] };
      const allowedOptions = [...currentSettings.allowedOverrideOptions];
      
      if (allowedOptions.includes(optionId)) {
        const index = allowedOptions.indexOf(optionId);
        allowedOptions.splice(index, 1);
      } else {
        allowedOptions.push(optionId);
      }
      
      return {
        ...prev,
        [stageId]: {
          ...currentSettings,
          allowedOverrideOptions: allowedOptions
        }
      };
    });
  };
  
  const toggleRequiresApproval = (stageId: number) => {
    setStageSettings(prev => {
      const currentSettings = { ...prev[stageId] };
      
      return {
        ...prev,
        [stageId]: {
          ...currentSettings,
          requiresApproval: !currentSettings.requiresApproval
        }
      };
    });
  };
  
  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      
      if (!patientId) {
        setError("No patient ID found");
        setSaving(false);
        return;
      }
      
      const response = await fetch(`/api/patients/${patientId}/dementia-stage-settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          settings: stageSettings
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to save settings');
      }
      
      const data = await response.json();
      
      if (data.requiresApproval) {
        toast.success('Settings update sent for patient approval', { duration: 5000 });
      } else {
        toast.success('Settings updated successfully', { duration: 3000 });
      }
      
      onClose();
    } catch (error: any) {
      console.error('Error saving settings:', error);
      setError(`Error saving settings: ${error.message}`);
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
      setEditing(false);
    }
  };
  
  const handleCancel = () => {
    setEditing(false);
    fetchSettings();
  };
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center w-full h-full">
      <div 
        className="fixed inset-0 bg-black bg-opacity-50" 
        onClick={onClose}
      ></div>
      
      <div 
        className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[80vh] overflow-y-auto z-10"
      >
        <div className="sticky top-0 bg-white border-b border-gray-200 flex justify-between items-center p-4">
          <h2 className="text-xl font-semibold text-gray-800">
            Dementia Stage Settings
          </h2>
          <button 
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors"
          >
            <FaTimes size={20} />
          </button>
        </div>
        
        <div className="p-4">
          <div className="mb-4">
            <p className="text-sm text-gray-600">
              Configure which settings are available to {patientName} at each dementia stage.
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Current stage: <span className="font-semibold">{currentStageName}</span>
            </p>
          </div>
          
          {loading ? (
            <div className="flex justify-center items-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-md font-semibold text-gray-700">
                  Settings by Dementia Stage
                </h3>
                
                {!editing ? (
                  <button
                    onClick={handleStartEditing}
                    className="flex items-center text-sm text-blue-600 hover:text-blue-800"
                  >
                    <FaCog className="mr-1" /> Change settings
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={handleCancel}
                      className="px-3 py-1 text-sm text-gray-600 border border-gray-300 rounded hover:bg-gray-100"
                      disabled={saving}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSave}
                      className="px-3 py-1 text-sm text-white bg-blue-600 rounded hover:bg-blue-700 flex items-center"
                      disabled={saving}
                    >
                      {saving ? (
                        <>
                          <div className="animate-spin h-4 w-4 border-t-2 border-b-2 border-white rounded-full mr-2"></div>
                          Saving...
                        </>
                      ) : (
                        'Save'
                      )}
                    </button>
                  </div>
                )}
              </div>
              
              <div className="space-y-6">
                {dementiaStages.map(stage => (
                  <div key={stage.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-semibold text-gray-800">{stage.name} Stage</h4>
                        <p className="text-xs text-gray-500">{stage.description}</p>
                      </div>
                      {currentDementiaStage === stage.id && (
                        <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">Current</span>
                      )}
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <h5 className="text-sm font-medium text-gray-700 mb-1">Allowed Access Options</h5>
                        <div className="grid grid-cols-1 gap-1">
                          {accessOptions.map(option => (
                            <div key={option.id} className="flex items-center">
                              <input
                                type="checkbox"
                                id={`access-${stage.id}-${option.id}`}
                                checked={stageSettings[stage.id]?.allowedAccessOptions.includes(option.id)}
                                onChange={() => editing && toggleAccessOption(stage.id, option.id)}
                                disabled={!editing}
                                className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                              />
                              <label
                                htmlFor={`access-${stage.id}-${option.id}`}
                                className={`text-sm ${editing ? 'text-gray-700' : 'text-gray-600'}`}
                              >
                                {option.name}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="text-sm font-medium text-gray-700 mb-1">Override Options</h5>
                        <div className="grid grid-cols-1 gap-1">
                          {overrideOptions.map(option => (
                            <div key={option.id} className="flex items-center">
                              <input
                                type="checkbox"
                                id={`override-${stage.id}-${option.id}`}
                                checked={stageSettings[stage.id]?.allowedOverrideOptions.includes(option.id)}
                                onChange={() => editing && toggleOverrideOption(stage.id, option.id)}
                                disabled={!editing}
                                className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                              />
                              <label
                                htmlFor={`override-${stage.id}-${option.id}`}
                                className={`text-sm ${editing ? 'text-gray-700' : 'text-gray-600'}`}
                              >
                                {option.name}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div>
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id={`approval-${stage.id}`}
                            checked={stageSettings[stage.id]?.requiresApproval}
                            onChange={() => editing && toggleRequiresApproval(stage.id)}
                            disabled={!editing}
                            className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                          <label
                            htmlFor={`approval-${stage.id}`}
                            className={`text-sm ${editing ? 'text-gray-700' : 'text-gray-600'}`}
                          >
                            Requires patient approval
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}; 