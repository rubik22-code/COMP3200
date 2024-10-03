import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { NotificationCenter } from '../common/Notification';
import { FaBell, FaSignOutAlt } from 'react-icons/fa';
import { AccessRequestNotification } from '../notifications/AccessRequestNotification';
import { toast } from 'react-hot-toast';
import { getLegacyFormatDataName } from '../../constants/dataCategories';

// Define notification type
interface Notification {
  id: number;
  message: string;
  data_type: string;
  caregiver_name?: string;
  created_at: string;
  notification_type?: string;
  type?: string;
  status?: string;
}

const DataCard = ({ title, data }: { title: string, data: any }) => {
  return (
    <div className="p-3 border-b border-gray-100 last:border-b-0">
      <div className="flex justify-between items-center">
        <span className="font-medium text-gray-700">{title}</span>
        <span className="font-bold text-gray-900">
          {data !== null && data !== undefined ? data : "Not available"}
        </span>
      </div>
    </div>
  );
};

export const PatientDashboard = () => {
  const navigate = useNavigate();
  const [patientInfo, setPatientInfo] = useState<any>({});
  const [dataCategories, setDataCategories] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const formatDataName = (key: string): string => {
    return getLegacyFormatDataName(key);
  };

  // Function to fetch patient data
  const fetchPatientData = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        if (!token) {
        navigate('/login');
          return;
        }
        
        // Get the user ID from the token
        const tokenData = JSON.parse(atob(token.split('.')[1]));
        const userId = tokenData.user_id;
        
        if (!userId) {
          setError('User ID not found in token');
          setLoading(false);
          return;
        }
        
        const response = await fetch(`/api/patient/${userId}/data`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch patient data');
        }
        
        const data = await response.json();
        
        // Update state with the fetched data
        setPatientInfo({
          name: data["Patient Info"].name || 'Unknown',
          age: data["Patient Info"].age || 0,
          dementia_stage: data["Patient Info"].dementia_stage || 'Unknown'
        });
        
        // Map API data to our standardized categories
        setDataCategories({
          // Map to standard categories, or fall back to whatever the API provides
          "Health Status": data["Health Status"] || data["Health Data"] || {},
          "Safety Status": data["Safety Status"] || data["Safety Data"] || {},
          "Daily Activities": data["Daily Activities"] || data["Routine Data"] || {},
          "Communication": data["Communication"] || data["Communication Data"] || {}
        });
        
        // Also fetch notifications
        fetchNotifications();
        setLoading(false);
      } catch (error) {
        console.error('Error fetching patient data:', error);
        setError('Failed to load your data. Please try again later.');
        setLoading(false);
      }
    };

  // Function to fetch notifications
  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch('/api/notifications', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        
        // Extract notifications - either directly from data or from data.notifications
        if (Array.isArray(data)) {
          setNotifications(data);
        } else if (data.notifications && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        } else {
          console.error("Unexpected notifications response format:", data);
        }
      } else {
        console.error("Failed to fetch notifications:", response.status);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  // Initial data loading
  useEffect(() => {
    const initializeUserData = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      
      // Extract user_id from token and store it in localStorage
      try {
        const tokenData = JSON.parse(atob(token.split('.')[1]));
        if (tokenData && tokenData.user_id) {
          localStorage.setItem('user_id', tokenData.user_id.toString());
          localStorage.setItem('userType', 'patient');
        }
      } catch (e) {
        console.error('Error parsing token:', e);
      }
      
      fetchPatientData();
    };
    
    initializeUserData();
  }, []);

  // Add a separate effect for background notification polling
  useEffect(() => {
    // Fetch notifications periodically for the notification center
    const interval = setInterval(fetchNotifications, 15000); // Every 15 seconds
    
    // Initial fetch
    fetchNotifications();
    
    return () => clearInterval(interval);
  }, []);

  // Function to handle notification response
  const handleNotificationResponse = async (notificationId: number, approved: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No authentication token found');
        return;
      }

      const response = await fetch('/api/notifications/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          notification_id: notificationId,
          approval_action: approved ? 'approved' : 'rejected'
        })
      });

      if (response.ok) {
        // Update local state to mark this notification as handled
        setNotifications(prevNotifications => 
          prevNotifications.map(n => 
            n.id === notificationId 
              ? { 
                  ...n, 
                  status: approved ? 'approved' : 'rejected',
                  handled: true // Add a handled flag for UI tracking
                }
              : n
          )
        );
        
        // Show success message
        toast.success(`Request ${approved ? 'approved' : 'rejected'} successfully`);
        
        // Refresh data
        fetchPatientData();
      } else {
        toast.error('Failed to process request');
      }
    } catch (error) {
      console.error('Error responding to notification:', error);
      toast.error('An error occurred');
    }
  };

  // Render notifications section
  const renderNotifications = () => {
    if (notifications.length === 0) {
      return (
        <div className="bg-white rounded-lg shadow p-4 text-center text-gray-500">
          No notifications at this time
        </div>
      );
    }

    // Create a map to track which notifications have been responded to in this session
    const [handledNotifications, setHandledNotifications] = useState<Record<number, boolean>>({});

    // Helper function to handle notification response and track it locally
    const handleResponse = (id: number, approve: boolean) => {
      handleNotificationResponse(id, approve);
      // Update our local tracking
      setHandledNotifications(prev => ({
        ...prev,
        [id]: true
      }));
    };

    return (
      <div className="space-y-4">
        {notifications.map(notification => {
          // Get notification type (accounting for both fields)
          const notificationType = notification.notification_type || notification.type;
          
          // Check if this notification has been handled either in backend or locally
          const isHandled = notification.status === 'approved' || 
                           notification.status === 'rejected' || 
                           handledNotifications[notification.id];
          
          // Special handling for privacy settings access requests, explicit approval, and dementia stage updates
          if (notificationType === 'privacy_settings_access' || 
              notificationType === 'explicit_approval' || 
              notificationType === 'dementia_stage_settings_update') {
            
            if (isHandled) {
              // For handled notifications, show a simple version
              return (
                <div key={notification.id} className="bg-white rounded-lg shadow p-4 mb-2">
                  <div className="flex justify-between">
                    <h3 className="font-medium">{notification.caregiver_name || 'Caregiver'}</h3>
                    <span className="text-xs text-gray-500">{new Date(notification.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-1">{notification.message}</p>
                  <p className="mt-2 text-sm font-medium text-blue-600">
                    Status: {notification.status === 'approved' ? 'Approved' : 'Rejected'}
                  </p>
                </div>
              );
            }
            
            return (
              <AccessRequestNotification
                key={notification.id}
                id={notification.id}
                message={notification.message}
                dataType={notification.data_type}
                caregiverName={notification.caregiver_name || 'Caregiver'}
                timestamp={notification.created_at}
                onAccept={(id) => handleResponse(id, true)}
                onReject={(id) => handleResponse(id, false)}
              />
            );
          }
          
          return (
            <div key={notification.id} className="bg-white rounded-lg shadow p-4 mb-2">
              <div className="flex justify-between">
                <h3 className="font-medium">{notification.caregiver_name || 'System'}</h3>
                <span className="text-xs text-gray-500">{new Date(notification.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-1">{notification.message}</p>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Include the NotificationCenter */}
      <NotificationCenter />
      
      {/* Header Section with Privacy Settings */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-1">Welcome, {patientInfo.name}</h1>
              <p className="text-xl text-gray-600">Your personal health dashboard</p>
            </div>
            <div className="mt-4 md:mt-0 flex space-x-3">
              <Link 
                to="/notifications" 
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors duration-200 flex items-center"
              >
                <FaBell className="h-5 w-5 mr-2" />
                Notifications
              </Link>
              <Link 
                to="/privacy-preferences" 
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors duration-200 flex items-center"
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
                  navigate('/patient_login');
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
                      ? 'text-green-600 border-b-2 border-green-600' 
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

      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-8">
          {/* Patient Info Sidebar */}
          <div className="w-full md:w-64">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-24">
              <div className="flex items-center justify-center mb-6">
                <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-3xl font-bold">
                  {patientInfo.name?.charAt(0) || "P"}
                </div>
              </div>
              <h2 className="text-xl font-semibold mb-4 text-gray-800">Patient Information</h2>
              <div className="space-y-4">
                {Object.entries(patientInfo).map(([key, value]) => (
                  key !== 'id' && key !== 'name' && (
                    <div key={key} className="border-b border-gray-100 pb-3 last:border-0">
                      <div className="text-sm text-gray-500 capitalize">{key.replace('_', ' ')}</div>
                      <div className="font-medium text-gray-800">{value as string}</div>
                    </div>
                  )
                ))}
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1">
            {loading ? (
              <div className="bg-white rounded-lg shadow-md p-6 text-center">
                <div className="text-lg text-gray-500">Loading your data...</div>
              </div>
            ) : (
              <>
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Patient Overview Card */}
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h2 className="text-xl font-semibold mb-4 text-gray-800">Your Health Overview</h2>
                  <p className="text-gray-600 mb-4">
                    Welcome to your health dashboard. Here you can monitor your health metrics, safety status, 
                    daily activities, and communication. Use the tabs above to navigate to specific information.
                  </p>
                      
                      {/* Information about notifications */}
                      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <h3 className="text-md font-semibold mb-2 text-blue-800">
                          <FaBell className="inline-block mr-2" /> 
                          Notification Center
                        </h3>
                        <p className="text-blue-700 text-sm">
                          Access requests and other notifications can be viewed and managed in the Notifications section. 
                          Click the "Notifications" button in the top navigation bar to respond to pending requests.
                        </p>
                      </div>
                </div>
                
                {/* Main data sections */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Health Status */}
                  <div className="bg-white rounded-lg shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                      <h2 className="text-lg font-semibold text-gray-800">Health Status</h2>
                    </div>
                    <div className="p-6">
                      {dataCategories["Health Status"] && Object.entries(dataCategories["Health Status"]).map(([key, value]) => (
                        <DataCard 
                          key={key} 
                          title={formatDataName(key)} 
                          data={value} 
                        />
                      ))}
                    </div>
                  </div>
                  
                  {/* Safety Status */}
                  <div className="bg-white rounded-lg shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <h2 className="text-lg font-semibold text-gray-800">Safety Status</h2>
                    </div>
                    <div className="p-6">
                      {dataCategories["Safety Status"] && Object.entries(dataCategories["Safety Status"]).map(([key, value]) => (
                        <DataCard 
                          key={key} 
                          title={formatDataName(key)} 
                          data={value}
                        />
                      ))}
                    </div>
                  </div>
                  
                  {/* Daily Activities */}
                  <div className="bg-white rounded-lg shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <h2 className="text-lg font-semibold text-gray-800">Daily Activities</h2>
                    </div>
                    <div className="p-6">
                      {dataCategories["Daily Activities"] && Object.entries(dataCategories["Daily Activities"]).map(([key, value]) => (
                        <DataCard 
                          key={key} 
                          title={formatDataName(key)} 
                          data={value}
                        />
                      ))}
                    </div>
                  </div>
                  
                  {/* Communication */}
                  <div className="bg-white rounded-lg shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                      <h2 className="text-lg font-semibold text-gray-800">Communication</h2>
                    </div>
                    <div className="p-6">
                      {dataCategories["Communication"] && Object.entries(dataCategories["Communication"]).map(([key, value]) => (
                        <DataCard 
                          key={key} 
                          title={formatDataName(key)} 
                          data={value}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Health Tab */}
            {activeTab === 'health' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">Health Status</h2>
                <div className="space-y-3">
                  {dataCategories["Health Status"] && Object.entries(dataCategories["Health Status"]).map(([key, value]) => (
                    <DataCard 
                      key={key} 
                      title={formatDataName(key)} 
                      data={value}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Safety Tab */}
            {activeTab === 'safety' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">Safety Status</h2>
                <div className="space-y-3">
                  {dataCategories["Safety Status"] && Object.entries(dataCategories["Safety Status"]).map(([key, value]) => (
                    <DataCard 
                      key={key} 
                      title={formatDataName(key)} 
                      data={value}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Daily Activities Tab */}
            {activeTab === 'daily' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">Daily Activities</h2>
                <div className="space-y-3">
                  {dataCategories["Daily Activities"] && Object.entries(dataCategories["Daily Activities"]).map(([key, value]) => (
                    <DataCard 
                      key={key} 
                      title={formatDataName(key)} 
                      data={value}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Communication Tab */}
            {activeTab === 'communication' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">Communication</h2>
                <div className="space-y-3">
                  {dataCategories["Communication"] && Object.entries(dataCategories["Communication"]).map(([key, value]) => (
                    <DataCard 
                      key={key} 
                      title={formatDataName(key)} 
                      data={value}
                    />
                  ))}
                </div>
              </div>
            )}
              </>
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
    </div>
  );
}; 