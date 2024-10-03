import { Link } from 'react-router-dom';

export const Welcome = () => {
  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-4xl mx-auto py-16 px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Dementia Care Access Control System
          </h1>
          <p className="text-xl text-gray-600">
            Secure and compassionate care management for patients and caregivers
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold text-gray-800">For Patients</h2>
              <p className="text-gray-600">
                Control your privacy preferences and manage who can access your information.
                Stay connected with your caregivers in a secure environment.
              </p>
              <Link
                to="/patient_login"
                className="block w-full bg-green-500 text-white text-center py-2 px-4 rounded hover:bg-green-600"
              >
                Patient Login
              </Link>
            </div>

            <div className="space-y-4">
              <h2 className="text-2xl font-semibold text-gray-800">For Caregivers</h2>
              <p className="text-gray-600">
                Access patient information with customisable privacy settings
                and detailed activity logging to provide better care.
              </p>
              <Link
                to="/caregiver_login"
                className="block w-full bg-blue-500 text-white text-center py-2 px-4 rounded hover:bg-blue-600"
              >
                Caregiver Login
              </Link>
            </div>
          </div>

          <div className="mt-10 pt-8 border-t border-gray-200">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4 text-center">Key Features</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium text-gray-800 mb-2">Privacy Control</h3>
                <p className="text-gray-600 text-sm">
                  Customisable privacy preferences with granular control over data access
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium text-gray-800 mb-2">Safety Monitoring</h3>
                <p className="text-gray-600 text-sm">
                  Emergency override options with transparent access logging
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium text-gray-800 mb-2">Balanced Approach</h3>
                <p className="text-gray-600 text-sm">
                  Designed to maintain patient dignity while ensuring necessary care
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center text-gray-500 text-sm">
          <p>
            This system is designed to support individuals with mild dementia and their caregivers.
            <br />
            For technical support, please contact your administrator.
          </p>
        </div>
      </div>
    </div>
  );
}; 