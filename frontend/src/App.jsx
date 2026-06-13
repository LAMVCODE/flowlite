import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import RequireRole from './components/RequireRole'
import AppLayout from './components/layout/AppLayout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import UsersPage from './pages/admin/UsersPage'
import RequestTypesPage from './pages/admin/RequestTypesPage'
import RequestsPage from './pages/requests/RequestsPage'
import NewRequestPage from './pages/requests/NewRequestPage'
import RequestDetailPage from './pages/requests/RequestDetailPage'
import ApprovalsPage from './pages/approvals/ApprovalsPage'
import ReportsPage from './pages/admin/ReportsPage'

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />

        {/* Requests — /new must come before /:id */}
        <Route path="/requests/new" element={<NewRequestPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />
        <Route path="/requests" element={<RequestsPage />} />

        <Route
          path="/approvals"
          element={
            <RequireRole roles={['approver', 'admin']}>
              <ApprovalsPage />
            </RequireRole>
          }
        />

        {/* Admin */}
        <Route path="/admin/users" element={<RequireRole role="admin"><UsersPage /></RequireRole>} />
        <Route path="/admin/request-types" element={<RequireRole role="admin"><RequestTypesPage /></RequireRole>} />
        <Route path="/admin/reports" element={<RequireRole roles={['admin', 'auditor']}><ReportsPage /></RequireRole>} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </BrowserRouter>
  )
}
