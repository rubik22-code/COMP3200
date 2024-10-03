import { useState, useEffect } from 'react';
import { getPatients } from '../../services/auth';
import { Patient } from '../../types';

export const PatientList = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const data = await getPatients();
        setPatients(data);
      } catch (error) {
        setError('Failed to load patients');
        console.error('Error fetching patients:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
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
        <h1 className="text-3xl font-semibold mb-8">Patients Directory</h1>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {patients.map((patient) => (
            <div key={patient.id} className="bg-white rounded-lg shadow-md p-6">
              <div className="mb-4">
                <h3 className="text-lg font-medium text-green-600">{patient.name}</h3>
                <div className="text-sm text-gray-500">ID: {patient.id}</div>
                <div className="text-sm text-gray-500">Username: {patient.username}</div>
                <div className="text-gray-600 font-medium mt-1">Age: {patient.age}</div>
              </div>
              <div className="border-t pt-4">
                <h4 className="text-lg font-medium mb-2">Patient Details</h4>
                <div className="space-y-1 text-gray-600">
                  <p>Dementia Stage: {patient.dementia_stage}</p>
                  <p>Relationship: {patient.relationship}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}; 