import React from 'react';

interface PatientDataSectionProps {
  title: string;
  data?: {
    [key: string]: string | number;
  };
}

export const PatientDataSection: React.FC<PatientDataSectionProps> = ({ title, data }) => {
  if (!data) return null;
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-xl font-semibold mb-4">{title}</h3>
      <div className="grid grid-cols-2 gap-4">
        {Object.entries(data).map(([key, value]) => (
          <div key={key} className="p-3 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-600">{key}</div>
            <div className="text-lg font-medium">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}; 