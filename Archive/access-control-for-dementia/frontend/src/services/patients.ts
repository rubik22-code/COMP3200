import axios from 'axios';
import type { Patient, PrivacySettings } from '../types';

const API_URL = '/api';

export const getPatients = async (): Promise<Patient[]> => {
  const response = await axios.get(`${API_URL}/patients`);
  return response.data.patients;
};

export const getAssignedPatients = async (): Promise<Patient[]> => {
  const token = localStorage.getItem('token');
  const response = await axios.get(`${API_URL}/patients/assigned`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  return response.data.patients;
};

export const getPatientDetails = async (patientId: number): Promise<Patient> => {
  const response = await axios.get(`${API_URL}/patients/${patientId}`);
  return response.data;
};

export const getPatientPrivacySettings = async (patientId: number): Promise<PrivacySettings> => {
  const response = await axios.get(`${API_URL}/patients/${patientId}/privacy`);
  return response.data;
};

export const updatePatientPrivacySettings = async (
  patientId: number, 
  settings: PrivacySettings
): Promise<void> => {
  await axios.put(`${API_URL}/patients/${patientId}/privacy`, settings);
}; 