import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { AuthProvider, useAuth } from './context/AuthContext';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import PredictionDetailPage from './pages/PredictionDetailPage';
import EditProfilePage from './pages/EditProfilePage';
import AccessManagementPage from './pages/AccessManagementPage';
import PatientLayout from './components/patient/PatientLayout';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

const ProtectedRoute = ({ children, allowedTypes }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (allowedTypes && !allowedTypes.includes(user.user_type)) {
    return <Navigate to="/login" />;
  }

  return children;
};

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AuthProvider>
          <Toaster position="top-right" />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Patient Routes - WITH SIDEBAR LAYOUT */}
            <Route
              path="/patient/dashboard"
              element={
                <ProtectedRoute allowedTypes={['patient']}>
                  <PatientLayout>
                    <PatientDashboard />
                  </PatientLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient/edit-profile"
              element={
                <ProtectedRoute allowedTypes={['patient']}>
                  <PatientLayout>
                    <EditProfilePage />
                  </PatientLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient/access"
              element={
                <ProtectedRoute allowedTypes={['patient']}>
                  <PatientLayout>
                    <AccessManagementPage />
                  </PatientLayout>
                </ProtectedRoute>
              }
            />

            {/* Doctor Routes - NO LAYOUT (they have their own) */}
            <Route
              path="/doctor/dashboard"
              element={
                <ProtectedRoute allowedTypes={['doctor']}>
                  <DoctorDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/doctor/prediction/:id"
              element={
                <ProtectedRoute allowedTypes={['doctor']}>
                  <PredictionDetailPage />
                </ProtectedRoute>
              }
            />

            <Route path="/" element={<Navigate to="/login" />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;