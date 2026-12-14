import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { Locale, ThemePreference, UserRole } from '@/domain/entities';
import type {
  AppDataSnapshot,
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

interface AppContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** UI-only simulated role for Phase 1–2 demonstration (never a security boundary). */
  mockRole: UserRole;
  setMockRole: (role: UserRole) => void;
  /** Simulated authentication session for Phase 2 demonstration. */
  isMockAuthenticated: boolean;
  mockLogin: (role: UserRole) => void;
  mockLogout: () => void;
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
  const [mockRole, setMockRoleState] = React.useState<UserRole>(getInitialMockRole);
  const [isMockAuthenticated, setIsMockAuthenticated] = React.useState<boolean>(getInitialMockAuth);
  const [providers] = React.useState<ProviderBundle>(() => initialBundle ?? createProviderBundle());

  const dp = providers.dataProvider;
  const fp = providers.faceServiceProvider;

  const appData = React.useSyncExternalStore<AppDataSnapshot | null>(
    dp ? (cb) => dp.subscribe(cb) : NOOP_SUBSCRIBE,
    dp ? () => dp.getSnapshot() : NULL_SNAPSHOT
  );

  const faceData = React.useSyncExternalStore<FaceDataSnapshot | null>(
    fp ? (cb) => fp.subscribe(cb) : NOOP_SUBSCRIBE,
    fp ? () => fp.getSnapshot() : NULL_SNAPSHOT
  );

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

  const setMockRole = React.useCallback((next: UserRole) => {
    setMockRoleState(next);
    if (typeof window !== 'undefined') window.localStorage.setItem(MOCK_ROLE_STORAGE_KEY, next);
  }, []);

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

  const value = React.useMemo<AppContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      locale,
      setLocale,
      mockRole,
      setMockRole,
      isMockAuthenticated,
      mockLogin,
      mockLogout,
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
      mockRole,
      setMockRole,
      isMockAuthenticated,
      mockLogin,
      mockLogout,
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
