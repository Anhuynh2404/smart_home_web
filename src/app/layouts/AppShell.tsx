import * as React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FlaskConical,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  RotateCcw,
  ScanFace,
  Settings,
  Shield,
  Sliders,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import type { Locale, ThemePreference, UserRole } from '@/domain/entities';
import type { SimulationScenario } from '@/domain/contracts/providers';
import { canAccessRoute } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { cn } from '@/shared/utilities/format';

interface NavItem {
  to: string;
  labelKey: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  groupKey: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'nav.groups.monitoring',
    items: [
      { to: '/', labelKey: 'nav.overview', Icon: LayoutDashboard },
      { to: '/devices', labelKey: 'nav.devices', Icon: Sliders },
      { to: '/environment', labelKey: 'nav.environment', Icon: Activity },
    ],
  },
  {
    groupKey: 'nav.groups.security',
    items: [
      { to: '/security', labelKey: 'nav.security', Icon: Shield },
      { to: '/faces', labelKey: 'nav.faces', Icon: ScanFace },
      { to: '/access', labelKey: 'nav.access', Icon: History },
    ],
  },
  {
    groupKey: 'nav.groups.operations',
    items: [
      { to: '/automation', labelKey: 'nav.automation', Icon: Workflow },
      { to: '/notifications', labelKey: 'nav.notifications', Icon: Bell },
      { to: '/diagnostics', labelKey: 'nav.diagnostics', Icon: Cpu },
      { to: '/logs', labelKey: 'nav.logs', Icon: FileText },
    ],
  },
  {
    groupKey: 'nav.groups.system',
    items: [
      { to: '/users', labelKey: 'nav.users', Icon: Users },
      { to: '/settings', labelKey: 'nav.settings', Icon: Settings },
    ],
  },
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

function getPageTitleKey(pathname: string): string {
  if (pathname === '/') return 'nav.overview';
  if (pathname.startsWith('/devices/')) return 'nav.deviceDetail';
  for (const g of NAV_GROUPS) {
    const found = g.items.find((i) => i.to === pathname);
    if (found) return found.labelKey;
  }
  return 'app.brand';
}

export function AppShell() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    theme,
    setTheme,
    locale,
    setLocale,
    mockRole,
    setMockRole,
    mockLogout,
    providers,
    demoController,
    appData,
  } = useAppContext();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const titleKey = getPageTitleKey(location.pathname);
  const unreadCount = appData ? appData.notifications.filter((n) => !n.read).length : 0;
  const overallStatus =
    appData &&
    appData.diagnostics.gateway.status === 'ONLINE' &&
    appData.diagnostics.nodes['node-esp32c3-01']?.status === 'ONLINE' &&
    appData.diagnostics.gateway.mqttBrokerUp
      ? 'ONLINE'
      : 'OFFLINE';

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => canAccessRoute(mockRole, item.to));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.groupKey} className="space-y-1">
            {!isCollapsed && (
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t(group.groupKey)}
              </p>
            )}
            {visibleItems.map((item) => {
              const link = (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                      isCollapsed && 'justify-center px-2',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-secondary-foreground hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  <item.Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {!isCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
                </NavLink>
              );

              if (isCollapsed) {
                return (
                  <Tooltip.Root key={item.to} delayDuration={150}>
                    <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Content
                        side="right"
                        sideOffset={8}
                        className="z-50 rounded-md border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground shadow-floating"
                      >
                        {t(item.labelKey)}
                      </Tooltip.Content>
                    </Tooltip.Portal>
                  </Tooltip.Root>
                );
              }
              return link;
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <Tooltip.Provider>
      <div className="flex min-h-screen w-full bg-canvas text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
        >
          {t('app.skipToContent')}
        </a>

        {/* Desktop collapsible sidebar */}
        <aside
          data-testid="desktop-sidebar"
          data-collapsed={collapsed ? 'true' : 'false'}
          className={cn(
            'hidden shrink-0 flex-col border-r border-border bg-surface transition-all duration-150 md:flex',
            collapsed ? 'w-16' : 'w-64'
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-border px-3">
            <Link to="/" className="flex items-center gap-2 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Home className="h-4 w-4" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">{t('app.brand')}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{t('app.subtitle')}</p>
                </div>
              )}
            </Link>
            <Button
              variant="ghost"
              size="icon"
              aria-label={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
              onClick={() => setCollapsed((c) => !c)}
              className="h-8 w-8 shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
          {renderNavLinks(collapsed)}
          {!collapsed && (
            <div className="border-t border-border p-3 text-xs text-muted-foreground">
              <p>
                {t('app.version')}: <span className="font-mono">V0.3.1-dev</span>
              </p>
            </div>
          )}
        </aside>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden" data-testid="mobile-drawer">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface shadow-modal">
              <div className="flex h-14 items-center justify-between border-b border-border px-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <Home className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-semibold">{t('app.brand')}</span>
                </div>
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
            </aside>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Demo / Simulated Data banner + Development-only Demo Control Panel */}
          {providers.mode === 'mock' && demoController && (
            <div
              data-testid="demo-mode-banner"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning-bg px-3 py-1.5 text-xs text-warning"
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {providers.isDemoArtifact ? t('app.demoArtifactBanner') : t('app.demoBanner')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label htmlFor="demo-scenario-select" className="sr-only">
                  {t('demo.scenarioLabel')}
                </label>
                <select
                  id="demo-scenario-select"
                  aria-label={t('demo.scenarioLabel')}
                  value={demoController.getScenario()}
                  onChange={(e) => demoController.setScenario(e.target.value as SimulationScenario)}
                  className="h-7 rounded border border-warning/40 bg-surface px-2 font-mono text-[11px] text-foreground"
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
                  className="inline-flex h-7 items-center gap-1 rounded border border-warning/40 bg-surface px-2 text-[11px] font-medium text-foreground hover:bg-muted"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t('demo.reset')}
                </button>
              </div>
            </div>
          )}

          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label={t('nav.openMenu')}
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
              <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                {t(titleKey)}
              </p>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:block">
                <StatusBadge status={overallStatus} />
              </div>

              <select
                aria-label={t('role.mockSelectorLabel')}
                value={mockRole}
                onChange={(e) => setMockRole(e.target.value as UserRole)}
                className="h-9 rounded-md border border-border-strong bg-canvas px-2 text-xs font-medium text-foreground"
              >
                <option value="ADMIN">{t('role.ADMIN')} (Sim)</option>
                <option value="MEMBER">{t('role.MEMBER')} (Sim)</option>
                <option value="VIEWER">{t('role.VIEWER')} (Sim)</option>
              </select>

              <select
                aria-label={t('language.label')}
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="h-9 rounded-md border border-border-strong bg-canvas px-2 text-xs font-medium text-foreground"
              >
                <option value="vi">VI</option>
                <option value="en">EN</option>
              </select>

              <div className="flex items-center rounded-md border border-border-strong bg-canvas p-0.5">
                {(
                  [
                    ['light', Sun, t('theme.light')],
                    ['dark', Moon, t('theme.dark')],
                    ['system', Monitor, t('theme.system')],
                  ] as [ThemePreference, React.ComponentType<{ className?: string }>, string][]
                ).map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-label={label}
                    aria-pressed={theme === mode}
                    onClick={() => setTheme(mode)}
                    className={cn(
                      'rounded p-1.5 transition-colors',
                      theme === mode
                        ? 'bg-primary text-primary-foreground'
                        : 'text-secondary-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ))}
              </div>

              <Link
                to="/notifications"
                aria-label={t('nav.notifications')}
                className="relative flex h-9 w-9 items-center justify-center rounded-md text-secondary-foreground hover:bg-muted hover:text-foreground"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    data-testid="topbar-unread-count"
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white"
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>

              <Button
                variant="ghost"
                size="icon"
                aria-label={t('auth.logout')}
                onClick={() => {
                  mockLogout();
                  navigate('/login');
                }}
                className="h-9 w-9"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </header>

          {/* Main content */}
          <main id="main-content" className="flex-1 p-4 sm:p-6">
            <div className="mx-auto max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
