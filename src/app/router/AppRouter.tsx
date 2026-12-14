import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/app/layouts/ErrorBoundary';
import { AppShell } from '@/app/layouts/AppShell';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { OverviewPage } from '@/features/dashboard/OverviewPage';
import { DevicesPage } from '@/features/devices/DevicesPage';
import { DeviceDetailPage } from '@/features/devices/DeviceDetailPage';
import { EnvironmentPage } from '@/features/environment/EnvironmentPage';
import { SecurityPage } from '@/features/security/SecurityPage';
import { FacesPage } from '@/features/faces/FacesPage';
import { AccessHistoryPage } from '@/features/access/AccessHistoryPage';
import { UsersPage } from '@/features/users/UsersPage';
import { AutomationPage } from '@/features/automation/AutomationPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { DiagnosticsPage } from '@/features/diagnostics/DiagnosticsPage';
import { LogsPage } from '@/features/logs/LogsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { NotFoundPage } from '@/features/shared/NotFoundPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Authentication layout (WEB-P01, WEB-P02) */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* Main application shell (WEB-P03..WEB-P15) */}
      <Route element={<AppShell />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/devices" element={<DevicesPage />} />
        <Route path="/devices/:deviceId" element={<DeviceDetailPage />} />
        <Route path="/environment" element={<EnvironmentPage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/faces" element={<FacesPage />} />
        <Route path="/access" element={<AccessHistoryPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/automation" element={<AutomationPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/diagnostics" element={<DiagnosticsPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function AppRouter() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
