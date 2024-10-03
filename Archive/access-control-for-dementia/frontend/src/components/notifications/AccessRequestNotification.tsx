import React, { useState } from 'react';
import { toast } from 'react-hot-toast';

interface AccessRequestNotificationProps {
  id: number;
  message: string;
  dataType: string;
  caregiverName: string;
  timestamp: string;
  onAccept: (id: number) => void;
  onReject: (id: number) => void;
}

export const AccessRequestNotification: React.FC<AccessRequestNotificationProps> = ({
  id,
  message,
  dataType,
  caregiverName,
  timestamp,
  onAccept,
  onReject
}) => {
  const formattedTime = new Date(timestamp).toLocaleString();
  const [hasResponded, setHasResponded] = useState(false);
  const [response, setResponse] = useState<'approved' | 'rejected' | null>(null);
  
  const handleAccept = () => {
    setHasResponded(true);
    setResponse('approved');
    onAccept(id);
    toast.success(`Access granted to ${caregiverName}`);
  };
  
  const handleReject = () => {
    setHasResponded(true);
    setResponse('rejected');
    onReject(id);
    toast.error(`Access denied to ${caregiverName}`);
  };
  
  return (
    <div className="bg-white rounded-lg shadow-md p-4 mb-3 border-l-4 border-blue-500">
      <div className="flex justify-between">
        <h3 className="font-medium text-gray-800">{caregiverName} - {dataType}</h3>
        <span className="text-xs text-gray-500">{formattedTime}</span>
      </div>
      <p className="text-sm text-gray-600 my-2">{message}</p>
      
      {!hasResponded ? (
        <div className="flex justify-end space-x-2 mt-2">
          <button
            onClick={handleReject}
            className="px-3 py-1 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
          >
            Deny
          </button>
          <button
            onClick={handleAccept}
            className="px-3 py-1 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors"
          >
            Approve
          </button>
        </div>
      ) : (
        <div className="mt-2 text-right">
          <span className={`inline-block px-2 py-1 rounded-md text-sm font-medium ${
            response === 'approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}>
            {response === 'approved' ? 'Approved' : 'Denied'}
          </span>
        </div>
      )}
    </div>
  );
}; 