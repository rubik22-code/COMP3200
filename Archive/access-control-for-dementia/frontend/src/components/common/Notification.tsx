import React, { useState, useEffect } from 'react';
import { FaTimes, FaBell } from 'react-icons/fa';
import { Link } from 'react-router-dom';

interface Notification {
  id: number;
  message: string;
  caregiver_name: string;
  data_type: string;
  data_points: string;
  reason: string;
  duration_minutes: number;
  created_at: string;
  read: boolean;
  type: string;
  notification_type?: string;
  status?: string;
}

const getDataTypeFriendlyName = (dataType: string): string => {
  const friendlyNames: { [key: string]: string } = {
    'motion_sensor': 'Motion Sensor',
    'door_sensor': 'Door Sensor',
    'temperature': 'Temperature',
    'humidity': 'Humidity',
    'light': 'Light Level',
    'noise': 'Noise Level',
    'air_quality': 'Air Quality',
    'location': 'Location',
    'activity': 'Activity',
    'sleep': 'Sleep Data',
    'heart_rate': 'Heart Rate',
    'blood_pressure': 'Blood Pressure',
    'medication': 'Medication',
    'fall_detection': 'Fall Detection'
  };
  return friendlyNames[dataType] || dataType;
};

const formatNotificationMessage = (notification: Notification): string => {
  switch (notification.type || notification.notification_type) {
    case 'emergency':
      return `Emergency: ${notification.message}`;
    case 'explicit_approval':
      return `Request for access to ${getDataTypeFriendlyName(notification.data_type)} data`;
    case 'privacy_settings_access':
      return `Request to modify privacy settings for ${notification.data_points.split(' ')[0]}`;
    case 'dementia_stage_settings_update':
      return `Dementia Stage Settings Update: ${notification.message}`;
    case 'privacy_update':
      return `Privacy settings updated for ${getDataTypeFriendlyName(notification.data_type)}`;
    case 'approval_response':
      return `Access request for ${getDataTypeFriendlyName(notification.data_type)} was ${notification.status}`;
    default:
      return notification.message;
  }
};

export const NotificationPopup: React.FC<{ notification: Notification; onClose: () => void }> = ({ 
  notification, 
  onClose 
}) => {
  const getNotificationTitle = () => {
    const notificationType = notification.type || notification.notification_type;
    
    switch (notificationType) {
      case 'emergency':
        return 'Emergency Access Alert';
      case 'explicit_approval':
        return 'Explicit Approval Request';
      case 'privacy_settings_access':
        return 'Privacy Settings Access Request';
      case 'dementia_stage_settings_update':
        return 'Dementia Stage Settings Update';
      case 'privacy_update':
        return 'Privacy Settings Update';
      case 'approval_response':
        return notification.status === 'approved' ? 'Access Request Approved' : 'Access Request Rejected';
      default:
        return 'Notification';
    }
  };

  const getBorderColor = () => {
    const notificationType = notification.type || notification.notification_type || '';
    switch (notificationType) {
      case 'emergency':
        return 'border-red-500';
      case 'explicit_approval':
        return 'border-blue-500';
      case 'privacy_settings_access':
        return 'border-purple-500';
      case 'dementia_stage_settings_update':
        return 'border-orange-500';
      case 'privacy_update':
        return 'border-green-500';
      case 'approval_response':
        return notification.status === 'approved' ? 'border-green-500' : 'border-red-500';
      default:
        return 'border-gray-500';
    }
  };

  const getIconColor = () => {
    const notificationType = notification.type || notification.notification_type || '';
    switch (notificationType) {
      case 'emergency':
        return 'text-red-500';
      case 'explicit_approval':
        return 'text-blue-500';
      case 'privacy_settings_access':
        return 'text-purple-500';
      case 'dementia_stage_settings_update':
        return 'text-orange-500';
      case 'privacy_update':
        return 'text-green-500';
      case 'approval_response':
        return notification.status === 'approved' ? 'text-green-500' : 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };  

  return (
    <div className={`fixed top-4 right-4 bg-white rounded-lg shadow-lg p-4 w-80 border-l-4 ${getBorderColor()} z-50 animate-slideIn`}>
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center">
          <FaBell className={`${getIconColor()} mr-2`} />
          <h3 className="font-semibold text-gray-800">{getNotificationTitle()}</h3>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <FaTimes />
        </button>
      </div>
      <div className="text-sm text-gray-600">
        <p className="mb-1">{formatNotificationMessage(notification)}</p>
        
        {notification.type === 'privacy_update' && notification.data_points && (
          <div className="mt-2 p-2 bg-gray-50 rounded">
            <p className="text-sm font-medium">Changes:</p>
            {notification.data_points.split(', ').map((change, idx) => (
              <p key={idx} className="text-sm text-gray-700">{change}</p>
            ))}
          </div>
        )}
        
        {notification.data_type && notification.type !== 'privacy_update' && (
          <p className="mb-1"><span className="font-semibold">Data type:</span> {getDataTypeFriendlyName(notification.data_type)}</p>
        )}
        
        <p className="mb-1">
          <span className="font-semibold">{notification.type === 'privacy_update' ? 'From: ' : 'Caregiver: '}</span>
          {notification.caregiver_name}
        </p>
        
        {notification.reason && (
          <p className="mb-1"><span className="font-semibold">Reason:</span> {notification.reason}</p>
        )}
        
        {notification.duration_minutes > 0 && (
          <p className="mb-1"><span className="font-semibold">Duration:</span> {notification.duration_minutes} minutes</p>
        )}
        
        <p className="text-xs text-gray-400 mt-2">
          {new Date(notification.created_at).toLocaleString()}
        </p>
      </div>
      <div className="mt-1 text-left">
        <Link 
          to="/notifications"
          className="text-blue-500 hover:underline text-sm"
        >
          View all notifications
        </Link>
      </div>
    </div>
  );
};

export const NotificationCenter: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showPopup, setShowPopup] = useState(false);
  const [currentNotification, setCurrentNotification] = useState<Notification | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  const [lastFetchTime, setLastFetchTime] = useState<number>(0);

  useEffect(() => {
    const storedUserType = localStorage.getItem('userType');
    setUserType(storedUserType);
  }, []);

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !userType) return;

      const now = Date.now();
      if (now - lastFetchTime < 2000) {
        return;
      }
      setLastFetchTime(now);

      const response = await fetch('/api/notifications', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch notifications');
      }

      const data = await response.json();
      
      const validTypes = userType === 'patient' 
        ? ['emergency', 'explicit_approval', 'privacy_settings_access', 'dementia_stage_settings_update']
        : ['privacy_update', 'approval_response'];
      
      const filteredNotifications = data.filter((n: Notification) => {
        const notificationType = n.type || n.notification_type || '';
        
        if (userType === 'patient') {
          return validTypes.includes(notificationType);
        }
        
        return validTypes.includes(notificationType);
      });
      
      setNotifications(filteredNotifications);
      
      const unreadNotifications = filteredNotifications.filter((n: Notification) => {
        if (!n.read) {
          const notificationType = n.type || n.notification_type || '';
          
          if (userType === 'patient') {
            return validTypes.includes(notificationType);
          } else {
            return validTypes.includes(notificationType);
          }
        }
        return false;
      });
      
      if (unreadNotifications.length > 0 && !showPopup) {
        const latestNotification = unreadNotifications[0];
        setCurrentNotification(latestNotification);
        setShowPopup(true);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const markAsRead = async (id: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        setNotifications(notifications.map(n => 
          n.id === id 
            ? { ...n, read: true }
            : n
        ));
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleClosePopup = () => {
    if (currentNotification) {
      markAsRead(currentNotification.id);
    }
    setShowPopup(false);
    setCurrentNotification(null);
  };

  useEffect(() => {
    if (userType) {
      fetchNotifications();
      
      const interval = setInterval(fetchNotifications, 3000);
      return () => clearInterval(interval);
    }
  }, [userType]);

  return (
    <>
      {showPopup && currentNotification && (
        <NotificationPopup 
          notification={currentNotification} 
          onClose={handleClosePopup} 
        />
      )}
    </>
  );
}; 