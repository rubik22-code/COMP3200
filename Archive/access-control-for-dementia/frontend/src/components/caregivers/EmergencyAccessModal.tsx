import React, { useState, useEffect } from 'react';
import { FaExclamationTriangle, FaTimes, FaClock } from 'react-icons/fa';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import { DATA_CATEGORIES } from '../../constants/dataCategories';

interface EmergencyAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: EmergencyAccessRequest) => void;
  patientId: number | null;
  patientName: string;
  mode: 'regular' | 'privacy';
}

export interface EmergencyAccessRequest {
  patientId: number;
  dataTypeId: number;
  durationMinutes: number;
  reason: string;
  dataPoints: string[];
}

export const EmergencyAccessModal: React.FC<EmergencyAccessModalProps> = ({ 
  isOpen, 
  onClose, 
  onSubmit,
  patientId,
  patientName,
  mode
}) => {
  const [durationMinutes, setDurationMinutes] = useState(5);
  const [reason, setReason] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedDataPoints, setSelectedDataPoints] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setDurationMinutes(5);
      setReason('');
      
      if (mode === 'privacy') {
        setSelectedCategory(1);
        setSelectedDataPoints(['Privacy Settings']);
      } else {
        setSelectedCategory(null);
        setSelectedDataPoints([]);
      }
    }
  }, [isOpen, mode]);

  const handleCategorySelect = (categoryId: number) => {
    setSelectedCategory(categoryId);
    setSelectedDataPoints([]);
  };

  const handleDataPointToggle = (dataPoint: string) => {
    if (selectedDataPoints.includes(dataPoint)) {
      setSelectedDataPoints(selectedDataPoints.filter(dp => dp !== dataPoint));
    } else {
      setSelectedDataPoints([...selectedDataPoints, dataPoint]);
    }
  };

  const handleSelectAllDataPoints = () => {
    if (!selectedCategory) return;
    
    const category = DATA_CATEGORIES.find(c => c.id === selectedCategory);
    if (category) {
      setSelectedDataPoints(category.dataPoints.map(dp => dp.displayName));
    }
  };

  const handleSubmit = () => {
    if (!patientId) return;
    
    if (mode === 'regular' && (!selectedCategory || selectedDataPoints.length === 0 || !reason)) {
      return;
    }
    
    if (mode === 'privacy' && !reason) {
      return;
    }

    const requestData = {
      patientId,
      dataTypeId: selectedCategory || 1,
      durationMinutes,
      reason,
      dataPoints: selectedDataPoints.length > 0 ? selectedDataPoints : ['Privacy Settings']
    };

    onSubmit(requestData);
  };

  if (!isOpen) return null;

  const modalTitle = mode === 'privacy' ? 'Privacy Settings Override Request' : 'Emergency Access Request';
  const modalDescription = mode === 'privacy' 
    ? 'This will temporarily enable privacy settings controls. The patient will be notified of this action.'
    : 'This will grant you emergency access to the selected data categories. The patient will be notified of this action.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className={`flex items-center justify-between ${
          mode === 'privacy' ? 'bg-purple-600' : 'bg-red-600'
        } text-white p-4 rounded-t-lg`}>
          <div className="flex items-center">
            <FaExclamationTriangle className="text-2xl mr-2" />
            <h2 className="text-xl font-bold">{modalTitle}</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-white hover:text-gray-200 focus:outline-none"
          >
            <FaTimes className="text-xl" />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-2">Patient Information</h3>
            <p className="text-gray-700">{patientName || 'No patient selected'}</p>
          </div>

          <div className="mb-6">
            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <FaExclamationTriangle className="h-5 w-5 text-yellow-400" />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-yellow-700">
                    {modalDescription}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-2 flex items-center">
              <FaClock className={`mr-2 ${mode === 'privacy' ? 'text-purple-500' : 'text-red-500'}`} />
              Access Duration
            </h3>
            <p className="text-gray-600 mb-2">
              How long do you need {mode === 'privacy' ? 'privacy override' : 'emergency access'}? ({durationMinutes} minutes)
            </p>
            <Slider
              min={5}
              max={120}
              step={5}
              marks={{
                5: '5 min',
                30: '30 min',
                60: '60 min',
                120: '120 min'
              }}
              value={durationMinutes}
              onChange={(value) => setDurationMinutes(value as number)}
              railStyle={{ backgroundColor: '#e2e8f0' }}
              trackStyle={{ backgroundColor: mode === 'privacy' ? '#9333ea' : '#e53e3e' }}
              handleStyle={{
                borderColor: mode === 'privacy' ? '#9333ea' : '#e53e3e',
                backgroundColor: mode === 'privacy' ? '#9333ea' : '#e53e3e',
              }}
            />
          </div>

          {mode === 'regular' && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-2">Select Data Category</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                {DATA_CATEGORIES.map(category => (
                  <button
                    key={category.id}
                    className={`flex items-center p-3 border rounded-lg ${
                      selectedCategory === category.id
                        ? 'border-red-500 bg-red-50'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                    onClick={() => handleCategorySelect(category.id)}
                  >
                    <div className="mr-3">{category.icon}</div>
                    <span>{category.displayName}</span>
                  </button>
                ))}
              </div>

              {selectedCategory && (
                <div className="mt-4">
                  <div className="flex justify-between mb-2">
                    <h4 className="font-medium">Select Data Points</h4>
                    <button
                      type="button"
                      className="text-sm text-red-600 hover:text-red-800"
                      onClick={handleSelectAllDataPoints}
                    >
                      Select All
                    </button>
                  </div>
                  <div className="bg-gray-50 p-3 border border-gray-200 rounded-lg">
                    {DATA_CATEGORIES
                      .find(c => c.id === selectedCategory)
                      ?.dataPoints.map(dataPoint => (
                        <div key={dataPoint.id} className="mb-2 last:mb-0">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              className="h-4 w-4 text-red-600"
                              checked={selectedDataPoints.includes(dataPoint.displayName)}
                              onChange={() => handleDataPointToggle(dataPoint.displayName)}
                            />
                            <span className="ml-2 text-gray-700">{dataPoint.displayName}</span>
                          </label>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-2">Reason for Request</h3>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please explain why you need emergency access...(required)"
              className="w-full p-3 border border-gray-300 rounded-md"
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className={`px-6 py-2 ${
                mode === 'privacy' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-red-600 hover:bg-red-700'
              } text-white rounded-md`}
              disabled={mode === 'regular' ? 
                (!selectedCategory || selectedDataPoints.length === 0 || !reason) : 
                !reason
              }
            >
              Submit Request
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}; 