import axios from 'axios';
import { Caregiver, Patient } from '../types';

const API_URL = '/api';

export const login = async (username: string, password: string) => {
  try {
    const response = await axios.post(`${API_URL}/token`, 
      `username=${username}&password=${password}`,
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      }
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      throw new Error('Invalid username or password');
    }
    throw new Error('Login failed. Please try again.');
  }
};

export const getPatientData = async (token: string) => {
  const response = await axios.get(`${API_URL}/patient/1/data`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return response.data;
};

export const getCaregivers = async (): Promise<Caregiver[]> => {
  const response = await axios.get(`${API_URL}/caregivers`);
  return response.data.caregivers;
};

export const getPatients = async (): Promise<Patient[]> => {
  const response = await axios.get(`${API_URL}/patients`);
  return response.data.patients;
};