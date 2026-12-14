import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/app/layouts/ErrorBoundary';
import { AppShell } from '@/app/layouts/AppShell';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { OverviewPage } from '@/features/dashboard/OverviewPage';
import { ModulePlaceholderPage } from '@/features/shared/ModulePlaceholderPage';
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
        <Route
          path="/devices"
          element={<ModulePlaceholderPage pageId="WEB-P04" titleKey="nav.devices" />}
        />
        <Route
          path="/devices/:deviceId"
          element={<ModulePlaceholderPage pageId="WEB-P05" titleKey="nav.deviceDetail" />}
        />
        <Route
          path="/environment"
          element={<ModulePlaceholderPage pageId="WEB-P06" titleKey="nav.environment" />}
        />
        <Route
          path="/security"
          element={<ModulePlaceholderPage pageId="WEB-P07" titleKey="nav.security" />}
        />
        <Route
          path="/faces"
          element={<ModulePlaceholderPage pageId="WEB-P08" titleKey="nav.faces" showFacePrivacy />}
        />
        <Route
          path="/access"
          element={<ModulePlaceholderPage pageId="WEB-P09" titleKey="nav.access" />}
        />
        <Route
          path="/users"
          element={<ModulePlaceholderPage pageId="WEB-P10" titleKey="nav.users" />}
        />
        <Route
          path="/automation"
          element={<ModulePlaceholderPage pageId="WEB-P11" titleKey="nav.automation" />}
        />
        <Route
          path="/notifications"
          element={<ModulePlaceholderPage pageId="WEB-P12" titleKey="nav.notifications" />}
        />
        <Route
          path="/diagnostics"
          element={<ModulePlaceholderPage pageId="WEB-P13" titleKey="nav.diagnostics" />}
        />
        <Route
          path="/logs"
          element={<ModulePlaceholderPage pageId="WEB-P14" titleKey="nav.logs" />}
        />
        <Route
          path="/settings"
          element={<ModulePlaceholderPage pageId="WEB-P15" titleKey="nav.settings" />}
        />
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
