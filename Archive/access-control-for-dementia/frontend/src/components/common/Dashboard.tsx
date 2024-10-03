import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import type { PatientData } from '../../types';

export const Dashboard = () => {
  const [patientData, setPatientData] = useState<PatientData | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token');
      const userType = localStorage.getItem('userType');

      if (!token && userType === 'patient') {
        navigate('/patient_login');
        return;
      }

      if (!token && userType === 'caregiver') {
        navigate('/caregiver_login');
        return;
      }

      try {
        const response = await fetch('/api/patient/1/data', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setPatientData(data);
        } else if (response.status === 401 && userType === 'patient') {
          navigate('/patient_login');
        } else if (response.status === 401 && userType === 'caregiver') {
          navigate('/caregiver_login');
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
  }, [navigate]);

  if (!patientData) {
    return <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="text-xl">Loading...</div>
    </div>;
  }

  const patientInfo = patientData["Patient Info"] || {};
  const { ["Patient Info"]: _, ...dataCategories } = patientData;

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-semibold">Patient Dashboard</h1>
          <Link 
            to="/privacy-preferences" 
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors duration-200"
          >
            Privacy Settings
          </Link>
        </div>

        <div className="flex gap-6">
          <div className="w-64">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-8">
              <h2 className="text-xl font-semibold mb-4 text-green-600">Patient Information</h2>
              <div className="space-y-3">
                {Object.entries(patientInfo).map(([key, value]) => (
                  <div key={key} className="border-b border-gray-100 pb-2 last:border-0">
                    <div className="text-sm text-gray-500">{key}</div>
                    <div className="font-medium text-gray-800">{value as string}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {Object.entries(dataCategories).map(([category, data]) => (
                <div key={category} className="bg-white rounded-lg shadow-md p-6">
                  <h2 className="text-xl font-semibold mb-4 text-green-600">{category}</h2>
                  <div className="space-y-2">
                    {Object.entries(data as object).map(([key, value]) => (
                      <div key={key} className="flex justify-between border-b border-gray-50 py-2 last:border-0">
                        <span className="text-gray-600">{key}</span>
                        <span className="font-medium text-gray-800">{value as string}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}; 