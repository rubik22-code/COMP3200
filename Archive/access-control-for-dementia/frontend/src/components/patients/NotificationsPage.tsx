import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';
import { toast } from 'react-hot-toast';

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
  expires_at?: string;
  data_type_id?: number;
}

// Single notification component to handle each notification's local state
const NotificationItem: React.FC<{
  notification: Notification;
  onApprove: (notification: Notification) => void;
  onReject: (notification: Notification) => void;
  onMarkRead: (id: number) => void;
}> = ({ notification, onApprove, onReject, onMarkRead }) => {
  // Track local state for both status and read
  const [localStatus, setLocalStatus] = useState(notification.status);
  const [localRead, setLocalRead] = useState(notification.read);
  
  // Update local state when notification props change
  useEffect(() => {
    setLocalStatus(notification.status);
    setLocalRead(notification.read);
  }, [notification.status, notification.read]);

  // Helper to handle approval with read marking
  const handleApprove = () => {
    // Mark as read and update status immediately in local state
    setLocalRead(true);
    setLocalStatus('approved');
    onMarkRead(notification.id); // Mark as read in API
    onApprove(notification);
  };

  // Helper to handle rejection with read marking
  const handleReject = () => {
    // Mark as read and update status immediately in local state
    setLocalRead(true);
    setLocalStatus('rejected');
    onMarkRead(notification.id); // Mark as read in API
    onReject(notification);
  };

  // Determine what kind of notification we're rendering
  let title = "Notification";
  let actions = null;
  
  // Use both type and notification_type for compatibility
  const notificationType = notification.type || notification.notification_type;
  
  if (notificationType === 'emergency') {
    title = 'Emergency Access Alert';
  } else if (notificationType === 'explicit_approval') {
    title = 'Explicit Approval Request';
    
    // Only show action buttons if notification is pending and not already handled locally
    if ((!localStatus || localStatus === 'pending') && !localRead) {
      actions = (
        <div className="flex mt-3 space-x-2">
          <button 
            onClick={handleApprove}
            className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            Approve
          </button>
          <button
            onClick={handleReject}
            className="px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            Reject
          </button>
        </div>
      );
    }
  } else if (notificationType === 'dementia_stage_settings_update') {
    title = 'Dementia Stage Settings Update';
    
    // Only show action buttons if notification is pending and not already handled locally
    if ((!localStatus || localStatus === 'pending') && !localRead) {
      actions = (
        <div className="flex mt-3 space-x-2">
          <button 
            onClick={handleApprove}
            className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            Approve
          </button>
          <button
            onClick={handleReject}
            className="px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            Reject
          </button>
        </div>
      );
    }
  } else if (notificationType === 'privacy_settings_access') {
    title = 'Privacy Settings Access Request';
    
    // Only show action buttons if notification is pending and not already handled locally
    if ((!localStatus || localStatus === 'pending') && !localRead) {
      actions = (
        <div className="flex mt-3 space-x-2">
          <button 
            onClick={handleApprove}
            className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            Approve
          </button>
          <button
            onClick={handleReject}
            className="px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            Reject
          </button>
        </div>
      );
    }
  } else if (notificationType === 'privacy_update') {
    title = 'Privacy Settings Update';
  } else if (notificationType === 'approval_response') {
    title = notification.status === 'approved' ? 'Access Request Approved' : 'Access Request Rejected';
  }
  
  return (
    <div className={`bg-white p-4 rounded-lg shadow mb-4 ${!localRead ? 'border-l-4 border-blue-500' : ''}`}>
      <div className="flex justify-between items-start">
        <div className="w-full">
          <div className="flex justify-between">
            <h3 className="font-medium">{title}</h3>
            {!localRead && (
              <button 
                onClick={() => {
                  setLocalRead(true);
                  onMarkRead(notification.id);
                }}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                Mark as read
              </button>
            )}
          </div>
          <p className="text-gray-600">{notification.message}</p>
          
          {notification.type === 'privacy_update' && notification.data_points && (
            <div className="mt-2 p-2 bg-gray-50 rounded">
              <p className="text-sm font-medium">Changes:</p>
              {notification.data_points.split(', ').map((change, idx) => (
                <p key={idx} className="text-sm text-gray-700">{change}</p>
              ))}
            </div>
          )}
          
          <div className="mt-2">
            {notification.data_type && notification.type !== 'privacy_update' && (
              <p className="text-sm text-gray-500">Data Type: {notification.data_type}</p>
            )}
            <p className="text-sm text-gray-500">
              {notification.type === 'privacy_update' ? 'From: ' : 'Caregiver: '}
              {notification.caregiver_name}
            </p>
            {notification.reason && (
              <p className="text-sm text-gray-500">Reason: {notification.reason}</p>
            )}
            {notification.duration_minutes > 0 && (
              <p className="text-sm text-gray-500">Duration: {notification.duration_minutes} minutes</p>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            {new Date(notification.created_at).toLocaleString()}
          </p>
          
          {/* Show status if the notification has been handled */}
          {localStatus && localStatus !== 'pending' && (
            <div className={`mt-3 text-sm font-medium ${localStatus === 'approved' ? 'text-green-600' : 'text-red-600'}`}>
              Status: {localStatus === 'approved' ? 'Approved' : 'Rejected'}
            </div>
          )}
          
          {/* Show actions if available */}
          {actions}
        </div>
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  
  // Use user-specific localStorage key for handled notifications
  const getHandledNotificationsKey = () => {
    const userId = localStorage.getItem('userId') || 'unknown';
    return `handledNotifications_${userType}_${userId}`;
  };
  
  // Initialize handledNotifications from localStorage if available using user-specific key
  const [handledNotifications, setHandledNotifications] = useState<Record<number, string>>(() => {
    // Wait until userType is loaded before trying to get from localStorage
    if (!userType) return {};
    
    const key = getHandledNotificationsKey();
    const savedHandledNotifications = localStorage.getItem(key);
    return savedHandledNotifications ? JSON.parse(savedHandledNotifications) : {};
  });

  // Save handledNotifications to localStorage whenever it changes
  useEffect(() => {
    if (!userType) return; // Don't save if userType not loaded yet
    const key = getHandledNotificationsKey();
    localStorage.setItem(key, JSON.stringify(handledNotifications));
  }, [handledNotifications, userType]);

  useEffect(() => {
    // Get user type from localStorage
    const storedUserType = localStorage.getItem('userType');
    setUserType(storedUserType);
  }, []);

  // Update handledNotifications when userType changes to load the correct data
  useEffect(() => {
    if (userType) {
      const key = getHandledNotificationsKey();
      const savedHandledNotifications = localStorage.getItem(key);
      if (savedHandledNotifications) {
        setHandledNotifications(JSON.parse(savedHandledNotifications));
      } else {
        setHandledNotifications({});
      }
    }
  }, [userType]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        
        if (!token && userType === 'patient') {
          navigate('/patient_login');
          return;
        }

        if (!token && userType === 'caregiver') {
          navigate('/caregiver_login');
          return;
        }
        
        const response = await fetch('/api/notifications', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (response.status === 401 && userType === 'patient') {
          localStorage.removeItem('token');
          navigate('/patient_login');
          return;
        }

        if (response.status === 401 && userType === 'caregiver') {
          localStorage.removeItem('token');
          navigate('/caregiver_login');
          return;
        }
        
        if (!response.ok) {
          throw new Error('Failed to fetch notifications');
        }
        
        const data = await response.json();

        // Filter notifications based on user type
        const validTypes = userType === 'patient' 
          ? ['emergency', 'explicit_approval', 'privacy_settings_access', 'dementia_stage_settings_update']
          : ['privacy_update', 'approval_response', 'dementia_stage_settings_update'];
        
        const filteredNotifications = data.filter((n: Notification) => {
          // Get notification type (accounting for both type and notification_type fields)
          const notificationType = n.type || n.notification_type || '';
          
          // For patients, include all relevant notification types
          if (userType === 'patient') {
            return validTypes.includes(notificationType);
          }
          
          // For caregivers, filter as before
          return validTypes.includes(notificationType);
        });

        // Apply any locally tracked status updates - only apply status for caregiver notifications or emergency notifications
        const updatedNotifications = filteredNotifications.map((n: Notification) => {
          const notificationType = n.type || n.notification_type || '';
          
          // For patients, only show status from API, not from local storage (except for emergency notifications)
          if (userType === 'patient' && notificationType !== 'emergency') {
            return n; // Keep original notification status from API for patients
          }
          
          // For caregivers, or for emergency notifications, apply local storage status if available
          if (handledNotifications[n.id]) {
            return { ...n, status: handledNotifications[n.id] };
          }
          return n;
        });

        setNotifications(updatedNotifications);
      } catch (error) {
        console.error('Error fetching notifications:', error);
        setError('Failed to load notifications. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    if (userType) {
      fetchNotifications();
      
      // Set up polling to keep notifications updated
      const interval = setInterval(fetchNotifications, 3000);
      return () => clearInterval(interval);
    }
  }, [navigate, userType, handledNotifications]);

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
        // Update local state but maintain visibility of explicit approval requests
        setNotifications(prevNotifications => 
          prevNotifications.map(n => 
            n.id === id 
              ? { ...n, read: true }
              : n
          )
        );
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Function to mark all notifications as read
  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      // Mark each unread notification as read individually
      const unreadNotifications = notifications.filter(n => !n.read);
      
      if (unreadNotifications.length === 0) {
        toast.success('No unread notifications to mark');
        return;
      }
      
      let successCount = 0;
      
      // Use Promise.all to process all requests in parallel
      await Promise.all(
        unreadNotifications.map(async (notification) => {
          try {
            const response = await fetch(`/api/notifications/${notification.id}/read`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`
              }
            });
            
            if (response.ok) {
              successCount++;
            }
          } catch (err) {
            console.error(`Error marking notification ${notification.id} as read:`, err);
          }
        })
      );
      
      if (successCount > 0) {
        // Update all notifications to be marked as read in local state
        setNotifications(prevNotifications => 
          prevNotifications.map(n => ({ ...n, read: true }))
        );
        toast.success(`Marked ${successCount} notifications as read`);
      } else {
        throw new Error('Failed to mark notifications as read');
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      toast.error('Failed to mark all notifications as read');
    }
  };

  const handleApproveRequest = async (notification: Notification) => {
    try {
      const response = await fetch(`/api/notifications/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          notification_id: notification.id,
          approval_action: 'approved'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to approve request');
      }

      // Update the local state to reflect the change
      setNotifications(prevNotifications => 
        prevNotifications.map(n => 
          n.id === notification.id 
            ? { 
                ...n, 
                status: 'approved', 
                read: true,
                // Ensure both type and notification_type have the status
                type: n.type,
                notification_type: n.notification_type 
              }
            : n
        )
      );

      // Also mark the notification as read
      markAsRead(notification.id);

      // Track this notification's status in our local state and localStorage
      setHandledNotifications(prev => {
        const updated = {
          ...prev,
          [notification.id]: 'approved'
        };
        return updated;
      });

      // Determine the event type based on notification type
      const notificationType = notification.type || notification.notification_type;
      let eventType = 'explicit_approval';
      
      if (notificationType === 'privacy_settings_access') {
        eventType = 'privacy_settings_access';
      } else if (notificationType === 'dementia_stage_settings_update') {
        eventType = 'dementia_stage_settings_update';
      }
      
      const dataTypeId = getDataTypeIdFromNotification(notification);

      // Dispatch an event to notify other components about the update
      const event = new CustomEvent('privacySettingsUpdated', {
        detail: {
          type: eventType,
          action: 'approve',
          dataTypeId,
          dataType: notification.data_type
        }
      });
      window.dispatchEvent(event);

      // For privacy settings access requests, also set a flag in localStorage
      // This provides a fallback mechanism in case the event doesn't work
      if (eventType === 'privacy_settings_access' && dataTypeId) {
        localStorage.setItem('forcePrivacyApproval', 'true');
        localStorage.setItem('forcePrivacyApprovalDataType', dataTypeId.toString());
      }

      // Show success message
      toast.success('Request approved successfully');
    } catch (error) {
      console.error('Error approving request:', error);
      toast.error('Failed to approve request');
    }
  };

  const handleRejectRequest = async (notification: Notification) => {
    try {
      const response = await fetch('/api/notifications/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          notification_id: notification.id,
          approval_action: 'rejected'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to reject request');
      }

      // Update notification in the local state to show it's been handled
      setNotifications(prevNotifications => 
        prevNotifications.map(n => 
          n.id === notification.id 
            ? { 
                ...n, 
                status: 'rejected', 
                read: true,
                // Ensure both type and notification_type have the status
                type: n.type,
                notification_type: n.notification_type 
              }
            : n
        )
      );

      // Also mark the notification as read
      markAsRead(notification.id);

      // Track this notification's status in our local state and localStorage
      setHandledNotifications(prev => {
        const updated = {
          ...prev,
          [notification.id]: 'rejected'
        };
        return updated;
      });

      // Determine the event type based on notification type
      const notificationType = notification.type || notification.notification_type;
      let eventType = 'explicit_approval';
      
      if (notificationType === 'privacy_settings_access') {
        eventType = 'privacy_settings_access';
      } else if (notificationType === 'dementia_stage_settings_update') {
        eventType = 'dementia_stage_settings_update';
      }
      
      const dataTypeId = getDataTypeIdFromNotification(notification);

      // Dispatch an event to notify other components about the update
      const event = new CustomEvent('privacySettingsUpdated', {
        detail: {
          type: eventType,
          action: 'reject',
          dataTypeId,
          dataType: notification.data_type
        }
      });
      window.dispatchEvent(event);

      toast.success('Request rejected successfully');
    } catch (error) {
      console.error('Error rejecting request:', error);
      toast.error('Failed to reject request');
    }
  };

  // Helper function to extract data type ID from notification
  const getDataTypeIdFromNotification = (notification: Notification): number | null => {
    // First check if notification already has a data_type_id field
    if (notification.data_type_id) {
      return notification.data_type_id;
    }
    
    // For privacy settings access, try to extract data type ID from data_points
    if (notification.type === 'privacy_settings_access' || notification.notification_type === 'privacy_settings_access') {
      if (notification.data_points && notification.data_points.includes('settings')) {
        // Extract from data points like "Health Data settings"
        const dataTypes = {
          'Health Data': 1,
          'Safety Data': 2,
          'Routine Data': 3,
          'Communication Data': 4
        };
        
        for (const [name, id] of Object.entries(dataTypes)) {
          if (notification.data_points.includes(name)) {
            return id;
          }
        }
      }
    }
    
    // Try to extract from data_type field if it's one of our known types
    if (notification.data_type) {
      const dataTypeMap = {
        'Health Data': 1,
        'Safety Data': 2,
        'Routine Data': 3,
        'Communication Data': 4
      };
      
      if (dataTypeMap[notification.data_type as keyof typeof dataTypeMap]) {
        const extractedId = dataTypeMap[notification.data_type as keyof typeof dataTypeMap];
        return extractedId;
      }
    }
    
    // For other types or if extraction failed
    return 1; // Default to Health Data (1) rather than null
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
            <div className="flex space-x-2">
              {notifications.some(n => !n.read) && (
                <button
                  onClick={markAllAsRead}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                >
                  Mark All as Read
                </button>
              )}
              <button
                onClick={() => navigate(userType === 'caregiver' ? '/caregiver-dashboard' : '/patient-dashboard')}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {loading ? (
            <div className="text-center p-12">
              <div className="spinner"></div>
              <p className="mt-4 text-gray-600">Loading notifications...</p>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded relative">
              {error}
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center p-12 bg-white rounded-lg shadow">
              <FaBell className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-lg font-medium text-gray-900">No notifications</h3>
              <p className="mt-1 text-sm text-gray-500">You don't have any notifications at the moment.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {notifications.map(notification => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onApprove={handleApproveRequest}
                  onReject={handleRejectRequest}
                  onMarkRead={markAsRead}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}; 