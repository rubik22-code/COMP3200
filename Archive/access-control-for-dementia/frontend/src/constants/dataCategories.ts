import { FaHeartbeat, FaHome, FaCalendarAlt, FaComments } from 'react-icons/fa';
import React from 'react';

export interface DataPoint {
  id: string;
  displayName: string;
  apiKey: string;
  description?: string;
}

export interface DataCategory {
  id: number;
  name: string;
  displayName: string;
  icon: React.ReactNode;
  description?: string;
  dataPoints: DataPoint[];
}

export const DATA_CATEGORIES: DataCategory[] = [
  { 
    id: 1, 
    name: 'health_status',
    displayName: 'Health Status', 
    icon: React.createElement(FaHeartbeat, { className: "text-red-500" }),
    description: 'Health-related information such as vital signs and medication status',
    dataPoints: [
      {
        id: 'heart_rate',
        displayName: 'Heart Rate',
        apiKey: 'heart_rate',
        description: 'Current heart rate readings'
      },
      {
        id: 'breathing_rate',
        displayName: 'Breathing Rate',
        apiKey: 'breathing_rate',
        description: 'Current breathing rate'
      },
      {
        id: 'medication_status',
        displayName: 'Medication Status',
        apiKey: 'medication',
        description: 'Medication adherence information'
      }
    ]
  },
  { 
    id: 2, 
    name: 'safety_status',
    displayName: 'Safety Status', 
    icon: React.createElement(FaHome, { className: "text-blue-500" }),
    description: 'Home safety information such as door locks and motion sensors',
    dataPoints: [
      {
        id: 'smart_lock_status',
        displayName: 'Smart Lock Status',
        apiKey: 'smart_lock',
        description: 'Status of door locks'
      },
      {
        id: 'motion_detection',
        displayName: 'Motion Detection',
        apiKey: 'motion_sensors',
        description: 'Motion sensor activity'
      },
      {
        id: 'last_camera_check',
        displayName: 'Last Camera Check',
        apiKey: 'camera',
        description: 'Last camera check timestamp'
      }
    ]
  },
  { 
    id: 3, 
    name: 'daily_activities',
    displayName: 'Daily Activities', 
    icon: React.createElement(FaCalendarAlt, { className: "text-green-500" }),
    description: 'Daily routine information such as sleep, meals, and physical activity',
    dataPoints: [
      {
        id: 'sleep_time',
        displayName: 'Sleep Time',
        apiKey: 'sleep',
        description: 'Sleep duration and quality'
      },
      {
        id: 'last_meal',
        displayName: 'Last Meal',
        apiKey: 'meals',
        description: 'Last recorded meal information'
      },
      {
        id: 'daily_steps',
        displayName: 'Daily Steps',
        apiKey: 'activity',
        description: 'Number of steps taken today'
      }
    ]
  },
  { 
    id: 4, 
    name: 'communication',
    displayName: 'Communication', 
    icon: React.createElement(FaComments, { className: "text-purple-500" }),
    description: 'Communication records including calls, messages, and social activity',
    dataPoints: [
      {
        id: 'recent_calls',
        displayName: 'Recent Calls',
        apiKey: 'calls',
        description: 'Recent call activity'
      },
      {
        id: 'recent_messages',
        displayName: 'Recent Messages',
        apiKey: 'messages',
        description: 'Recent messaging activity'
      },
      {
        id: 'social_activity',
        displayName: 'Social Activity',
        apiKey: 'social',
        description: 'Social interaction records'
      }
    ]
  }
];

export const getDataTypeById = (id: number): DataCategory | undefined => {
  return DATA_CATEGORIES.find(category => category.id === id);
};

export const getDataPointById = (categoryId: number, dataPointId: string): DataPoint | undefined => {
  const category = getDataTypeById(categoryId);
  return category?.dataPoints.find(dataPoint => dataPoint.id === dataPointId);
};

export const getCategoryNameMapping = (): Record<string, number> => {
  const mapping: Record<string, number> = {};
  
  DATA_CATEGORIES.forEach(category => {
    mapping[category.name] = category.id;
    mapping[category.displayName] = category.id;
    mapping[category.displayName.toLowerCase()] = category.id;
  });
  
  mapping['health_data'] = 1;
  mapping['health data'] = 1;
  mapping['health information'] = 1;
  mapping['health'] = 1;
  
  mapping['safety_data'] = 2;
  mapping['safety data'] = 2;
  mapping['safety'] = 2;
  
  mapping['routine_data'] = 3;
  mapping['routine data'] = 3;
  mapping['daily_routine'] = 3;
  mapping['daily routine'] = 3;
  mapping['routine'] = 3;
  
  mapping['communication_data'] = 4;
  mapping['communication data'] = 4;
  
  return mapping;
};

export const getDataPointByDisplayName = (displayName: string): { categoryId: number, dataPoint: DataPoint } | undefined => {
  for (const category of DATA_CATEGORIES) {
    const dataPoint = category.dataPoints.find(dp => 
      dp.displayName === displayName || 
      dp.displayName.toLowerCase() === displayName.toLowerCase()
    );
    
    if (dataPoint) {
      return { categoryId: category.id, dataPoint };
    }
  }
  
  return undefined;
};

export const getLegacyFormatDataName = (key: string): string => {
  const mappings: Record<string, string> = {
    'heart_rate': 'Heart Rate',
    'breathing_rate': 'Breathing Rate', 
    'medication': 'Medication Status',
    'medication_status': 'Medication Status',
    'smart_lock': 'Smart Lock Status',
    'motion_sensors': 'Motion Detection',
    'camera': 'Last Camera Check',
    'sleep': 'Sleep Time',
    'meals': 'Last Meal',
    'last_meal': 'Last Meal',
    'activity': 'Daily Steps',
    'daily_steps': 'Daily Steps',
    'calls': 'Recent Calls',
    'recent_calls': 'Recent Calls',
    'messages': 'Recent Messages',
    'recent_messages': 'Recent Messages',
    'social': 'Social Activity',
    'social_activity': 'Social Activity'
  };
  
  return mappings[key] || key.replace(/_/g, ' ');
}; 