import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bell, Cpu, DoorClosed, ScanFace, Server, Sliders } from 'lucide-react';
import type { PowerState } from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { SensorCard } from '@/shared/components/SensorCard';
import { DeviceCard } from '@/shared/components/DeviceCard';
import { LoadingState } from '@/shared/components/LoadingState';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { OfflineState } from '@/shared/components/OfflineState';
import { formatDateTime } from '@/shared/utilities/format';

export function OverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { providers, dataProvider, demoController, appData, faceData, mockRole, locale } =
    useAppContext();

  if (searchParams.get('statePreview') === 'all') {
    return (
      <div className="space-y-6" data-testid="state-preview-showcase">
        <PageHeader title={t('dashboard.title')} description={t('dashboard.simulatedNotice')} />
        <OfflineState />
        <div className="grid gap-4 md:grid-cols-3">
          <LoadingState />
          <EmptyState />
          <ErrorState onRetry={() => demoController?.reset()} />
        </div>
      </div>
    );
  }

  if (!dataProvider || !appData || !faceData) {
    return (
      <ErrorState
        title={t('states.providerUnavailableTitle')}
        description={providers.unavailableReason ?? t('states.providerUnavailableDescription')}
      />
    );
  }

  const { home, devices, sensors, commands, diagnostics, telemetrySeries, notifications, nowMs } =
    appData;
  const { accessEvents } = faceData;

  const canControl = hasCapability(mockRole, 'CONTROL_DEVICES');
  const espNode = diagnostics.nodes['node-esp32c3-01'];
  const onlineControllers =
    (diagnostics.gateway.status === 'ONLINE' ? 1 : 0) + (espNode?.status === 'ONLINE' ? 1 : 0);
  const activeLoads = devices.filter(
    (d) => d.type !== 'DOOR_LOCK' && d.reportedState.power === 'ON'
  ).length;
  const unreadCount = notifications.filter((n) => !n.read).length;
  const doorDevice = devices.find((d) => d.type === 'DOOR_LOCK');
  const isOfflineSystem =
    diagnostics.gateway.status !== 'ONLINE' || !diagnostics.gateway.mqttBrokerUp;

  const handleRequestPower = (deviceId: string, power: PowerState) => {
    void dataProvider
      .sendDeviceCommand({
        deviceId,
        power,
        clientRequestId: `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
        actorRole: mockRole,
      })
      .catch(() => {
        // Handled via audit/status state
      });
  };

  const recentPoints = telemetrySeries.slice(-12).map((pt) => ({
    time: new Date(pt.ts).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    temperatureC: pt.temperatureC ?? null,
    humidityPct: pt.humidityPct ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t('dashboard.title')} description={t('dashboard.description')} />

      {isOfflineSystem && <OfflineState />}

      {/* Derived System Overview KPI Row */}
      <section
        aria-label={t('dashboard.systemStatus')}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Link to="/diagnostics" className="block">
          <Card className="h-full transition-colors hover:border-primary">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium">{t('dashboard.gatewayStatus')}</CardTitle>
              <Server className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1">
              <StatusBadge status={diagnostics.gateway.status} />
              <p className="text-xs text-muted-foreground tabular-nums">
                {t('dashboard.controllersOnline')}: {onlineControllers}/2
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/diagnostics" className="block">
          <Card className="h-full transition-colors hover:border-primary">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium">{t('dashboard.esp32Status')}</CardTitle>
              <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1">
              <StatusBadge status={espNode?.status ?? 'UNKNOWN'} />
              <p className="font-mono text-xs text-muted-foreground">XIAO ESP32-C3</p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/devices" className="block">
          <Card className="h-full transition-colors hover:border-primary">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium">{t('dashboard.activeDevices')}</CardTitle>
              <Sliders className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums">{activeLoads}/2</p>
              <p className="text-xs text-muted-foreground">{t('dashboard.simulatedNotice')}</p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/faces" className="block">
          <Card className="h-full transition-colors hover:border-primary">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium">
                {t('dashboard.faceServiceStatus')}
              </CardTitle>
              <ScanFace className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1">
              <StatusBadge status={diagnostics.faceService.state} />
              <p className="truncate font-mono text-xs text-muted-foreground">
                {diagnostics.faceService.modelVersion ?? t('status.UNKNOWN')}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/notifications" className="block">
          <Card className="h-full transition-colors hover:border-primary">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium">
                {t('dashboard.unreadNotifications')}
              </CardTitle>
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-2xl font-semibold tabular-nums">{unreadCount}</p>
              <p className="text-xs text-muted-foreground">
                {t('dashboard.doorStatus')}: {doorDevice?.reportedState.lock ?? 'UNKNOWN'}
              </p>
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Environmental Sensors */}
      <section aria-label={t('dashboard.environmentSection')} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {t('dashboard.environmentSection')}
          </h2>
          <Link to="/environment" className="text-xs font-medium text-primary hover:underline">
            {t('device.viewDetails')}
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sensors.map((sensor) => (
            <SensorCard
              key={sensor.sensorId}
              sensor={sensor}
              nowMs={nowMs}
              staleSeconds={home.settings.staleSeconds}
            />
          ))}
        </div>
      </section>

      {/* Quick Device Controls & Door */}
      <section aria-label={t('dashboard.devicesSection')} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {t('dashboard.devicesSection')}
          </h2>
          <Link to="/devices" className="text-xs font-medium text-primary hover:underline">
            {t('device.viewDetails')}
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((device) => (
            <DeviceCard
              key={device.deviceId}
              device={device}
              latestCommand={commands.find((c) => c.deviceId === device.deviceId)}
              nowMs={nowMs}
              staleSeconds={home.settings.staleSeconds}
              canControl={canControl}
              onRequestPower={handleRequestPower}
              onViewDetails={(id) => navigate(`/devices/${id}`)}
            />
          ))}
        </div>
      </section>

      {/* Telemetry Trend Preview (DEF-P1-004 fixed: isAnimationActive={false}) & Security/Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('dashboard.telemetryChartTitle')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={recentPoints} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                  <XAxis dataKey="time" stroke="var(--fg-secondary)" fontSize={12} />
                  <YAxis stroke="var(--fg-secondary)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="temperatureC"
                    name={`${t('dashboard.temperature')} (°C)`}
                    stroke="#0D9488"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="humidityPct"
                    name={`${t('dashboard.humidity')} (%)`}
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{t('dashboard.recentActivity')}</CardTitle>
              <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
            </div>
            <DoorClosed className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3">
            {accessEvents.slice(0, 3).map((ev) => (
              <div
                key={ev.eventId}
                className="space-y-1 rounded-md border border-border bg-canvas p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-muted-foreground">{ev.eventId.slice(0, 8)}</span>
                  <StatusBadge
                    status={ev.recognition.result === 'ACCEPTED' ? 'SUCCESS' : 'FAILED'}
                  />
                </div>
                <p className="text-secondary-foreground tabular-nums">
                  {formatDateTime(ev.ts, locale)}
                </p>
                <p className="text-muted-foreground">
                  Auth: {ev.authorization.result} · Actuator: {ev.actuator.result} · Door:{' '}
                  {ev.doorState.position}/{ev.doorState.lock}
                </p>
              </div>
            ))}
            {commands.slice(0, 2).map((c) => (
              <div
                key={c.commandId}
                className="flex items-center justify-between rounded-md border border-border bg-canvas px-3 py-2 text-xs"
              >
                <span className="font-mono">
                  {c.deviceId} → {c.params.power}
                </span>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
