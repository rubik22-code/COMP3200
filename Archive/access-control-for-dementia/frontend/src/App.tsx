import { Routes, Route, Navigate } from 'react-router-dom';
import { Welcome } from './components/common/Welcome';
import { PatientLogin } from './components/patients/PatientLogin';
import { CaregiverLogin } from './components/caregivers/CaregiverLogin';
import { PatientDashboard } from './components/patients/PatientDashboard';
import { CaregiverDashboard } from './components/caregivers/CaregiverDashboard';
import { PatientList } from './components/patients/PatientList';
import { CaregiverList } from './components/caregivers/CaregiverList';
import { PrivacyPreferences } from './components/privacy/PrivacyPreferences';
import { Toaster } from 'react-hot-toast';
import { NotificationsPage } from './components/patients/NotificationsPage';

function App() {
  return (
    <>
      <Toaster 
        position="top-right" 
        toastOptions={{
          duration: 5000,
          style: {
            background: '#fff',
            color: '#333',
          },
        }}
      />
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/patient_login" element={<PatientLogin />} />
        <Route path="/caregiver_login" element={<CaregiverLogin />} />
        <Route path="/caregiver-dashboard" element={<CaregiverDashboard />} />
        <Route path="/patient-dashboard" element={<PatientDashboard />} />
        <Route path="/patients" element={<PatientList />} />
        <Route path="/caregivers" element={<CaregiverList />} />
        <Route path="/privacy-preferences" element={<PrivacyPreferences />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;