import * as React from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  ScanFace,
  Search,
  Settings,
  Shield,
  Sliders,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import type { Locale, UserRole } from '@/domain/entities';
import type { SimulationScenario } from '@/domain/contracts/providers';
import { canAccessRoute } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { Button } from '@/shared/components/Button';
import { cn } from '@/shared/utilities/format';

interface NavItem {
  to: string;
  labelKey: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.overview', Icon: LayoutDashboard },
  { to: '/automation', labelKey: 'nav.automation', Icon: Workflow },
  { to: '/devices', labelKey: 'nav.devices', Icon: Sliders },
  { to: '/environment', labelKey: 'nav.environment', Icon: Activity },
  { to: '/security', labelKey: 'nav.security', Icon: Shield },
  { to: '/faces', labelKey: 'nav.faces', Icon: ScanFace },
  { to: '/access', labelKey: 'nav.access', Icon: History },
  { to: '/notifications', labelKey: 'nav.notifications', Icon: Bell },
  { to: '/diagnostics', labelKey: 'nav.diagnostics', Icon: Cpu },
  { to: '/logs', labelKey: 'nav.logs', Icon: FileText },
  { to: '/users', labelKey: 'nav.users', Icon: Users },
  { to: '/settings', labelKey: 'nav.settings', Icon: Settings },
];

const SCENARIOS: SimulationScenario[] = [
  'NORMAL',
  'ESP32_OFFLINE',
  'RASPBERRY_PI_OFFLINE',
  'MQTT_DISCONNECTED',
  'FACE_SERVICE_UNAVAILABLE',
  'SENSOR_STALE',
  'SENSOR_INVALID',
  'COMMAND_SUCCESS',
  'COMMAND_FAILURE',
  'COMMAND_TIMEOUT',
  'LATE_ACK',
  'DUPLICATE_ACK',
  'OUT_OF_ORDER_ACK',
  'UNKNOWN_PERSON',
  'ENROLLMENT_FAILURE',
];

export function AppShell() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    theme,
    resolvedTheme,
    setTheme,
    locale,
    setLocale,
    mockRole,
    setMockRole,
    authState,
    signOut,
    providers,
    demoController,
    appData,
  } = useAppContext();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [devBarMinimized, setDevBarMinimized] = React.useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false);
  const profileMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [profileMenuOpen]);

  const unreadCount = appData ? appData.notifications.filter((n) => !n.read).length : 0;
  const visibleNavItems = NAV_ITEMS.filter((item) => canAccessRoute(mockRole, item.to));
  const cleanUserName =
    (appData?.user.displayName ?? 'Nguyen An')
      .replace(/\s*\((Demo|Emulator Admin)\)\s*/i, '')
      .trim() || 'Nguyen An';

  if (providers.mode === 'firebase') {
    if (!providers.dataProvider) {
      return (
        <div className="flex h-dvh w-full items-center justify-center bg-canvas p-6">
          <div className="max-w-md rounded-2xl bg-surface p-6 text-center shadow-card ring-1 ring-border">
            <h1 className="text-lg font-semibold text-foreground">Backend Unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {providers.unavailableReason ?? 'Firebase provider is not configured.'}
            </p>
          </div>
        </div>
      );
    }
    if (authState.status === 'loading') {
      return (
        <div className="flex h-dvh w-full items-center justify-center bg-canvas p-6 text-sm text-muted-foreground">
          {t('common.loading')}
        </div>
      );
    }
    if (authState.status === 'unauthenticated') {
      return <Navigate to="/login" replace />;
    }
    if (authState.status === 'error') {
      return (
        <div className="flex h-dvh w-full items-center justify-center bg-canvas p-6">
          <div className="max-w-md space-y-4 rounded-2xl bg-surface p-6 text-center shadow-card ring-1 ring-border">
            <h1 className="text-lg font-semibold text-danger">Session Access Denied</h1>
            <p className="text-sm text-muted-foreground">
              {authState.errorMessage ?? 'Your account cannot access this home.'}
            </p>
            <Button
              type="button"
              onClick={() => {
                void signOut().then(() => navigate('/login'));
              }}
            >
              {t('auth.logout')}
            </Button>
          </div>
        </div>
      );
    }
  }
  const userInitials = cleanUserName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav
      aria-label="Main navigation"
      className="sidebar-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-4"
    >
      {visibleNavItems.map((item) => {
        const isNotif = item.to === '/notifications';
        const link = (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-2.5 rounded-xl py-1 text-[11px] font-semibold uppercase tracking-wide transition-all duration-200 ease-out',
                isCollapsed ? 'justify-center px-0' : 'px-1',
                isActive ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] transition-all duration-200 ease-out',
                    isActive
                      ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                      : 'bg-transparent text-muted-foreground group-hover:bg-[#F3F5F7] group-hover:text-foreground dark:group-hover:bg-muted'
                  )}
                >
                  <item.Icon className="h-4 w-4" aria-hidden="true" />
                  {isNotif && unreadCount > 0 && !isActive && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#C81E1E] ring-2 ring-surface" />
                  )}
                </span>
                {!isCollapsed && (
                  <span
                    className={cn(
                      'flex-1 truncate rounded-[8px] px-2.5 py-1.5 transition-all duration-200 ease-out',
                      isActive
                        ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                        : 'bg-transparent group-hover:bg-[#F3F5F7] dark:group-hover:bg-muted'
                    )}
                  >
                    {t(item.labelKey)}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );

        if (isCollapsed) {
          return (
            <Tooltip.Root key={item.to} delayDuration={150}>
              <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="right"
                  sideOffset={10}
                  className="z-50 rounded-lg bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground shadow-floating dark:border dark:border-border"
                >
                  {t(item.labelKey)}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          );
        }
        return link;
      })}
    </nav>
  );

  return (
    <Tooltip.Provider>
      <div className="flex h-dvh w-full overflow-hidden bg-canvas text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-xs font-semibold focus:text-primary-foreground"
        >
          {t('app.skipToContent')}
        </a>

        {/* Desktop Left Sidebar (~224px pure white, fixed height) */}
        <aside
          data-testid="desktop-sidebar"
          data-collapsed={collapsed ? 'true' : 'false'}
          className={cn(
            'hidden h-dvh shrink-0 flex-col border-r border-gray-100 bg-white transition-all duration-200 ease-out dark:border-border dark:bg-[#131F24] md:flex',
            collapsed ? 'w-[72px]' : 'w-[224px]'
          )}
        >
          {/* Minimalist Smart Home Wordmark (pinned at top) */}
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            <Link to="/" className="flex items-center gap-2 overflow-hidden">
              {collapsed ? (
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-extrabold tracking-tighter text-primary-foreground">
                  SH
                </span>
              ) : (
                <span className="truncate font-sans text-lg font-extrabold tracking-[0.14em] text-primary">
                  SMART HOME
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
              onClick={() => setCollapsed((c) => !c)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tile hover:text-foreground"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {renderNavLinks(collapsed)}

          {/* Pinned Bottom Logout */}
          <div className="mt-auto shrink-0 border-t border-gray-100 p-3 dark:border-border">
            <button
              type="button"
              onClick={() => {
                void signOut().then(() => navigate('/login'));
              }}
              aria-label={t('auth.logout')}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-all duration-200 hover:bg-danger-bg/60 hover:text-danger',
                collapsed && 'justify-center px-0'
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>{t('auth.logout')}</span>}
            </button>
          </div>
        </aside>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden" data-testid="mobile-drawer">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface shadow-modal">
              <div className="flex h-16 items-center justify-between px-5">
                <span className="font-sans text-lg font-extrabold tracking-[0.14em] text-primary">
                  SMART HOME
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('nav.closeMenu')}
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
              {renderNavLinks(false)}
              <div className="mt-auto p-4">
                <button
                  type="button"
                  onClick={() => {
                    void signOut().then(() => navigate('/login'));
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:bg-danger-bg/60 hover:text-danger"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{t('auth.logout')}</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Right Column (Pinned Header + Independently Scrollable Main Content) */}
        <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
          {/* Solid Pure White Top Header Bar (h-16 / 64px, pinned at top) */}
          <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-gray-100 bg-white px-4 dark:border-border dark:bg-[#131F24] sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label={t('nav.openMenu')}
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>

              {/* Distinct Soft Gray Rounded Search Bar */}
              <div className="relative hidden sm:flex items-center">
                <input
                  type="search"
                  readOnly
                  onClick={() => navigate('/devices')}
                  placeholder={
                    locale === 'vi' ? 'Tìm thiết bị, cảm biến...' : 'Search devices, sensors...'
                  }
                  aria-label={t('common.search')}
                  className="h-10 w-60 cursor-pointer rounded-full bg-[#F3F5F7] pl-4 pr-10 text-xs font-medium text-[#111827] placeholder:text-[#6B7280] transition-colors duration-200 hover:bg-[#E9EEF2] dark:bg-[#18272D] dark:text-foreground dark:placeholder:text-muted-foreground lg:w-72"
                />
                <Search
                  className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#6B7280] dark:text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Right Header Controls — Cohesive h-10 #F3F5F7 Pill Containers with gap-3 */}
            <div className="flex shrink-0 items-center gap-3">
              {/* + Thêm thiết bị pill */}
              <button
                type="button"
                disabled
                aria-disabled="true"
                title={
                  locale === 'vi'
                    ? 'Chưa khả dụng: MVP chỉ hỗ trợ phần cứng đã xác nhận'
                    : 'Unavailable: MVP supports confirmed hardware only'
                }
                className="hidden lg:inline-flex h-10 cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F3F5F7] px-4 text-xs font-semibold text-[#9CA3AF] opacity-70 dark:bg-[#18272D]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'vi' ? 'Thêm thiết bị' : 'Add Device'}</span>
              </button>

              {/* VI / EN Language Pill */}
              <div className="flex h-10 items-center rounded-full bg-[#F3F5F7] p-1 text-[11px] font-bold dark:bg-[#18272D]">
                {(['vi', 'en'] as Locale[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-label={code === 'vi' ? 'Tiếng Việt' : 'English'}
                    aria-pressed={locale === code}
                    onClick={() => setLocale(code)}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-full px-3 uppercase transition-all duration-200',
                      locale === code
                        ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-muted-foreground dark:hover:text-foreground'
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>

              {/* Light / Dark Mode Pill Toggle */}
              <div className="flex h-10 items-center rounded-full bg-[#F3F5F7] p-1 dark:bg-[#18272D]">
                <button
                  type="button"
                  aria-label={t('theme.dark')}
                  aria-pressed={
                    theme === 'dark' || (theme === 'system' && resolvedTheme === 'dark')
                  }
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200',
                    resolvedTheme === 'dark'
                      ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                      : 'text-[#6B7280] hover:text-[#111827] dark:text-muted-foreground dark:hover:text-foreground'
                  )}
                >
                  <Moon className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={t('theme.light')}
                  aria-pressed={
                    theme === 'light' || (theme === 'system' && resolvedTheme === 'light')
                  }
                  onClick={() => setTheme('light')}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200',
                    resolvedTheme === 'light'
                      ? 'bg-amber-400 text-white shadow-sm'
                      : 'text-[#6B7280] hover:text-[#111827] dark:text-muted-foreground dark:hover:text-foreground'
                  )}
                >
                  <Sun className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Notification Bell Pill */}
              <Link
                to="/notifications"
                aria-label={t('nav.notifications')}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F5F7] text-[#4B5563] transition-colors duration-200 hover:bg-[#E9EEF2] hover:text-[#111827] dark:bg-[#18272D] dark:text-muted-foreground dark:hover:text-foreground"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    data-testid="topbar-unread-count"
                    className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C81E1E] px-1 text-[10px] font-bold text-white"
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>

              {/* User Profile Pill + Dropdown Menu (Clean, No Truncation!) */}
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 items-center gap-2.5 rounded-full bg-[#F3F5F7] py-1 pl-1.5 pr-3.5 transition-colors duration-200 hover:bg-[#E9EEF2] dark:bg-[#18272D] dark:hover:bg-muted"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A4D43] text-[11px] font-bold text-white dark:bg-[#2D8A78]">
                    {userInitials}
                  </span>
                  <span className="hidden whitespace-nowrap text-xs font-semibold text-[#111827] dark:text-foreground sm:inline">
                    {cleanUserName}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 text-[#6B7280] transition-transform duration-200',
                      profileMenuOpen && 'rotate-180'
                    )}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl bg-white p-3 shadow-floating ring-1 ring-gray-100 dark:bg-[#18272D] dark:ring-border"
                  >
                    <div className="border-b border-gray-100 pb-2.5 dark:border-border">
                      <p className="text-xs font-bold text-foreground">{cleanUserName}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {t(`role.${mockRole}`)} ·{' '}
                        {providers.mode === 'firebase'
                          ? 'Local Emulator'
                          : locale === 'vi'
                            ? 'Chế độ mô phỏng'
                            : 'Demo Mode'}
                      </p>
                    </div>

                    {providers.mode === 'mock' && (
                      <div className="py-2.5">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {t('role.mockSelectorLabel')}
                        </p>
                        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F5F7] p-1 dark:bg-[#131F24]">
                          {(['ADMIN', 'MEMBER', 'VIEWER'] as UserRole[]).map((roleOption) => (
                            <button
                              key={roleOption}
                              type="button"
                              onClick={() => setMockRole(roleOption)}
                              className={cn(
                                'rounded-md py-1 text-[10px] font-bold transition-colors',
                                mockRole === roleOption
                                  ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              {roleOption}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 border-t border-gray-100 pt-2 dark:border-border">
                      <Link
                        to="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-[#F3F5F7] dark:hover:bg-muted"
                      >
                        <Settings
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>{t('nav.settings')}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void signOut().then(() => navigate('/login'));
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#C81E1E] hover:bg-danger-bg/60"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('auth.logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Container (Only scrollable pane; pb-24 clears floating Simulation bar) */}
          <main
            id="main-content"
            className="flex-1 overflow-y-auto px-4 pb-24 pt-5 sm:px-6 sm:pb-24 sm:pt-5"
          >
            <div className="mx-auto max-w-[1440px]">
              <Outlet />
            </div>
          </main>
        </div>

        {/* Slim Collapsible Floating Dev Bar for Simulation Mode (Keeps Top Hierarchy Clean!) */}
        {providers.mode === 'firebase' && providers.isEmulatorMode && (
          <div
            data-testid="emulator-mode-banner"
            className="fixed bottom-3 right-3 z-40 flex items-center gap-2 rounded-full bg-surface/95 px-3.5 py-1.5 text-[11px] font-semibold text-primary shadow-floating ring-1 ring-border backdrop-blur-md dark:bg-elevated/95"
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                authState.connected ? 'bg-emerald-500' : 'bg-amber-500'
              )}
              aria-hidden="true"
            />
            <span>LOCAL EMULATOR · SIMULATED HARDWARE</span>
          </div>
        )}
        {providers.mode === 'mock' && demoController && (
          <div
            data-testid="demo-mode-banner"
            className="fixed bottom-3 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-end gap-2 rounded-2xl bg-surface/95 px-3 py-1.5 text-xs shadow-floating ring-1 ring-border backdrop-blur-md transition-all duration-200 dark:bg-elevated/95 sm:rounded-full"
          >
            <button
              type="button"
              onClick={() => setDevBarMinimized((m) => !m)}
              className="inline-flex items-center gap-1.5 font-semibold text-primary"
              aria-label={devBarMinimized ? 'Mở thanh mô phỏng' : 'Thu gọn thanh mô phỏng'}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-fg">
                <FlaskConical className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold tracking-wide">
                {locale === 'vi' ? 'MÔ PHỎNG' : 'DEMO'}
              </span>
            </button>

            {!devBarMinimized && (
              <>
                <span className="h-3.5 w-px bg-border" aria-hidden="true" />
                <select
                  aria-label={t('role.mockSelectorLabel')}
                  value={mockRole}
                  onChange={(e) => setMockRole(e.target.value as UserRole)}
                  className="h-7 rounded-full bg-canvas px-2.5 text-[11px] font-semibold text-foreground"
                >
                  <option value="ADMIN">{t('role.ADMIN')}</option>
                  <option value="MEMBER">{t('role.MEMBER')}</option>
                  <option value="VIEWER">{t('role.VIEWER')}</option>
                </select>
                <label htmlFor="demo-scenario-select" className="sr-only">
                  {t('demo.scenarioLabel')}
                </label>
                <select
                  id="demo-scenario-select"
                  aria-label={t('demo.scenarioLabel')}
                  value={demoController.getScenario()}
                  onChange={(e) => demoController.setScenario(e.target.value as SimulationScenario)}
                  className="h-7 rounded-full bg-canvas px-2.5 font-mono text-[11px] font-medium text-foreground"
                >
                  {SCENARIOS.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => demoController.reset()}
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-canvas px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{t('demo.reset')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDevBarMinimized(true)}
                  aria-label="Thu gọn"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </Tooltip.Provider>
  );
}
