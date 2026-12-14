import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { Locale, ThemePreference, UserRole } from '@/domain/entities';
import type {
  AppDataSnapshot,
  AuthSessionState,
  DataProvider,
  DemoSimulationController,
  FaceDataSnapshot,
  FaceServiceProvider,
} from '@/domain/contracts/providers';
import { createProviderBundle, type ProviderBundle } from '@/data/providers/providerFactory';
import { persistLocale } from '@/i18n';

export const THEME_STORAGE_KEY = 'smarthome.theme';
export const MOCK_ROLE_STORAGE_KEY = 'smarthome.mockRole';
export const MOCK_AUTH_STORAGE_KEY = 'smarthome.mockAuthenticated';

const MOCK_AUTH_STATE: AuthSessionState = {
  status: 'authenticated',
  uid: 'u-demo-admin',
  email: 'admin.demo@smarthome.local',
  errorCode: null,
  errorMessage: null,
  connected: true,
};

const UNAVAILABLE_AUTH_STATE: AuthSessionState = {
  status: 'error',
  uid: null,
  email: null,
  errorCode: 'PROVIDER_UNAVAILABLE',
  errorMessage: 'Backend provider is not configured.',
  connected: false,
};

interface AppContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /**
   * Active user role:
   * - In Mock mode: UI-only simulated role.
   * - In Firebase Emulator mode: server-authoritative role from `/homes/{homeId}/members/{uid}`.
   */
  mockRole: UserRole;
  setMockRole: (role: UserRole) => void;
  /** Simulated authentication session for Demo mode. */
  isMockAuthenticated: boolean;
  mockLogin: (role: UserRole) => void;
  mockLogout: () => void;
  /** Backend authentication state (real in Firebase Emulator mode; authenticated in Demo mode). */
  authState: AuthSessionState;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  providers: ProviderBundle;
  dataProvider: DataProvider | null;
  faceServiceProvider: FaceServiceProvider | null;
  demoController: DemoSimulationController | null;
  appData: AppDataSnapshot | null;
  faceData: FaceDataSnapshot | null;
}

const AppContext = React.createContext<AppContextValue | null>(null);

const NOOP_SUBSCRIBE = () => () => {};
const NULL_SNAPSHOT = () => null;

function getInitialTheme(): ThemePreference {
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  }
  return 'system';
}

function getInitialMockRole(): UserRole {
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(MOCK_ROLE_STORAGE_KEY);
    if (stored === 'ADMIN' || stored === 'MEMBER' || stored === 'VIEWER') return stored;
  }
  return 'ADMIN';
}

function getInitialMockAuth(): boolean {
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
    if (stored === 'false') return false;
  }
  return true;
}

function resolveSystemTheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function AppProvider({
  children,
  initialBundle,
}: {
  children: React.ReactNode;
  initialBundle?: ProviderBundle;
}) {
  const { i18n } = useTranslation();
  const [theme, setThemeState] = React.useState<ThemePreference>(getInitialTheme);
  const [systemTheme, setSystemTheme] = React.useState<'light' | 'dark'>(resolveSystemTheme);
  const [mockRoleState, setMockRoleState] = React.useState<UserRole>(getInitialMockRole);
  const [isMockAuthenticated, setIsMockAuthenticated] = React.useState<boolean>(getInitialMockAuth);
  const [providers] = React.useState<ProviderBundle>(() => initialBundle ?? createProviderBundle());

  const dp = providers.dataProvider;
  const fp = providers.faceServiceProvider;
  const authCtrl = providers.authController ?? null;

  const appData = React.useSyncExternalStore<AppDataSnapshot | null>(
    dp ? (cb) => dp.subscribe(cb) : NOOP_SUBSCRIBE,
    dp ? () => dp.getSnapshot() : NULL_SNAPSHOT
  );

  const faceData = React.useSyncExternalStore<FaceDataSnapshot | null>(
    fp ? (cb) => fp.subscribe(cb) : NOOP_SUBSCRIBE,
    fp ? () => fp.getSnapshot() : NULL_SNAPSHOT
  );

  const authState = React.useSyncExternalStore<AuthSessionState>(
    authCtrl ? (cb) => authCtrl.subscribeAuth(cb) : NOOP_SUBSCRIBE,
    authCtrl
      ? () => authCtrl.getAuthState()
      : () => (providers.mode === 'mock' ? MOCK_AUTH_STATE : UNAVAILABLE_AUTH_STATE)
  );

  const effectiveRole: UserRole =
    providers.mode === 'firebase' ? (appData?.member.role ?? 'VIEWER') : mockRoleState;

  const resolvedTheme = theme === 'system' ? systemTheme : theme;
  const locale: Locale = i18n.language === 'en' ? 'en' : 'vi';

  React.useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const setTheme = React.useCallback((next: ThemePreference) => {
    setThemeState(next);
    if (typeof window !== 'undefined') window.localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const setLocale = React.useCallback(
    (next: Locale) => {
      void i18n.changeLanguage(next);
      persistLocale(next);
    },
    [i18n]
  );

  const setMockRole = React.useCallback(
    (next: UserRole) => {
      if (providers.mode === 'firebase') return; // Role is strictly backend-controlled in Firebase mode
      setMockRoleState(next);
      if (typeof window !== 'undefined') window.localStorage.setItem(MOCK_ROLE_STORAGE_KEY, next);
    },
    [providers.mode]
  );

  const mockLogin = React.useCallback((role: UserRole) => {
    setMockRoleState(role);
    setIsMockAuthenticated(true);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MOCK_ROLE_STORAGE_KEY, role);
      window.localStorage.setItem(MOCK_AUTH_STORAGE_KEY, 'true');
    }
  }, []);

  const mockLogout = React.useCallback(() => {
    setIsMockAuthenticated(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MOCK_AUTH_STORAGE_KEY, 'false');
    }
  }, []);

  const signInWithEmail = React.useCallback(
    async (email: string, password: string) => {
      if (authCtrl) {
        await authCtrl.signIn(email, password);
        return;
      }
      mockLogin(mockRoleState);
    },
    [authCtrl, mockLogin, mockRoleState]
  );

  const signOut = React.useCallback(async () => {
    if (authCtrl) {
      await authCtrl.signOut();
      return;
    }
    mockLogout();
  }, [authCtrl, mockLogout]);

  const sendPasswordReset = React.useCallback(
    async (email: string) => {
      if (authCtrl) {
        await authCtrl.sendPasswordReset(email);
      }
    },
    [authCtrl]
  );

  const value = React.useMemo<AppContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      locale,
      setLocale,
      mockRole: effectiveRole,
      setMockRole,
      isMockAuthenticated,
      mockLogin,
      mockLogout,
      authState,
      signInWithEmail,
      signOut,
      sendPasswordReset,
      providers,
      dataProvider: dp,
      faceServiceProvider: fp,
      demoController: providers.demoController,
      appData,
      faceData,
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      locale,
      setLocale,
      effectiveRole,
      setMockRole,
      isMockAuthenticated,
      mockLogin,
      mockLogout,
      authState,
      signInWithEmail,
      signOut,
      sendPasswordReset,
      providers,
      dp,
      fp,
      appData,
      faceData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppContext(): AppContextValue {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
