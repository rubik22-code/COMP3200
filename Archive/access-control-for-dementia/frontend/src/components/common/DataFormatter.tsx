import React from 'react';
import { DATA_CATEGORIES, getLegacyFormatDataName, DataPoint } from '../../constants/dataCategories';

interface DataFormatterProps {
  data: any;
  category: string;
}

export const DataFormatter: React.FC<DataFormatterProps> = ({ data, category }) => {
  const standardCategory = DATA_CATEGORIES.find(c => 
    c.displayName === category || c.name === category);
    
  if (!standardCategory || !data) {
    return <div>No data available</div>;
  }
  
  return (
    <div className="space-y-3">
      {Object.entries(data).filter(([key]) => !key.startsWith('__')).map(([key, value]) => {
        const standardDataPoint = standardCategory.dataPoints.find(dp => 
          dp.apiKey === key || dp.id === key);
          
        const displayName = standardDataPoint ? 
          standardDataPoint.displayName : 
          getLegacyFormatDataName(key);
          
        return (
          <div key={key} className="mb-3 p-3 rounded-lg bg-gray-50">
            <div className="flex justify-between items-center">
              <h4 className="font-medium">{displayName}</h4>
              <div className="text-gray-700">{value as React.ReactNode}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const getStandardCategoryName = (category: string): string => {
  const mapping: Record<string, string> = {
    'Health Data': 'Health Status',
    'Health Information': 'Health Status',
    'Safety Data': 'Safety Status',
    'Routine Data': 'Daily Activities',
    'Daily Routine': 'Daily Activities',
    'Communication Data': 'Communication'
  };
  
  return mapping[category] || category;
};

export const formatDataValue = (value: any, dataPointName: string): string => {
  let standardDataPoint: DataPoint | undefined;
  
  for (const category of DATA_CATEGORIES) {
    const dataPoint = category.dataPoints.find(dp => 
      dp.displayName === dataPointName || 
      dp.id === dataPointName.toLowerCase().replace(/ /g, '_')
    );
    
    if (dataPoint) {
      standardDataPoint = dataPoint;
      break;
    }
  }
  
  if (!standardDataPoint) {
    return String(value);
  }
  
  switch (standardDataPoint.id) {
    case 'heart_rate':
      return `${value} bpm`;
    case 'breathing_rate':
      return `${value} bpm`;
    case 'sleep_time':
      return `${value} hours`;
    case 'daily_steps':
      return `${value} steps`;
    default:
      return String(value);
  }
}; 