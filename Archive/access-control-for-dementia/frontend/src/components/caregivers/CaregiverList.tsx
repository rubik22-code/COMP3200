import { useState, useEffect } from 'react';
import { getCaregivers } from '../../services/auth';
import { Caregiver } from '../../types';

export const CaregiverList = () => {
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCaregivers = async () => {
      try {
        const data = await getCaregivers();
        setCaregivers(data);
      } catch (error) {
        setError('Failed to load caregivers');
        console.error('Error fetching caregivers:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCaregivers();
  }, []);

  if (loading) {
    return <div className="text-center p-4">Loading...</div>;
  }

  if (error) {
    return <div className="text-center p-4 text-red-500">{error}</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-semibold mb-8">Caregivers Directory</h1>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {caregivers.map((caregiver) => (
            <div key={caregiver.id} className="bg-white rounded-lg shadow-md p-6">
              <div className="mb-4">
                <h3 className="text-xl font-semibold text-blue-600">{caregiver.name}</h3>
                <div className="text-sm text-gray-500">Username: {caregiver.username}</div>
                <div className="text-gray-600 font-medium mt-1">{caregiver.type}</div>
              </div>
              <div className="border-t pt-4">
                <h4 className="text-lg font-medium mb-2">Assigned Patient</h4>
                <div className="space-y-1 text-gray-600">
                  <p>Name: {caregiver.assigned_user_name}</p>
                  <p>Age: {caregiver.assigned_user_age}</p>
                  <p>Stage: {caregiver.assigned_user_stage}</p>
                  <p className="text-sm text-gray-500">ID: {caregiver.assigned_user_id}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}; 