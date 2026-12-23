import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import Documents from './pages/Documents'
import Chat from './pages/Chat'
import Profile from './pages/Profile'
import Company from './pages/Company'
import Platform from './pages/Platform'
import ServerWakeBanner from './components/ServerWakeBanner'
import './index.css'

const queryClient = new QueryClient()

const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem('token')
  return token ? children : <Navigate to="/login" replace />
}

const StaffRoute = ({ children }) => {
  const { isStaff, isLoading } = useAuth()
  if (isLoading) return null
  return isStaff ? children : <Navigate to="/dashboard" replace />
}

// Panel de plataforma: el backend exige SUPER_ADMIN en /api/platform/**.
const SuperAdminRoute = ({ children }) => {
  const { isSuperAdmin, isLoading } = useAuth()
  if (isLoading) return null
  return isSuperAdmin ? children : <Navigate to="/dashboard" replace />
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ServerWakeBanner />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              {/* El mail de recuperación apunta acá (FRONTEND_URL del backend + ?token=...). */}
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              {/* Todos los roles leen documentos (el backend filtra por organización/área);
                  solo el SUPER_ADMIN ve las acciones de subir y borrar. */}
              <Route path="/documents" element={<PrivateRoute><Documents /></PrivateRoute>} />
              <Route path="/chat" element={<PrivateRoute><Chat /></PrivateRoute>} />
              <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
              <Route path="/company" element={<PrivateRoute><StaffRoute><Company /></StaffRoute></PrivateRoute>} />
              <Route path="/platform" element={<PrivateRoute><SuperAdminRoute><Platform /></SuperAdminRoute></PrivateRoute>} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
