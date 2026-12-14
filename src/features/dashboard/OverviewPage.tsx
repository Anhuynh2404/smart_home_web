import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import { Cpu, DoorClosed, ScanFace, Server } from 'lucide-react';
import type {
  AccessEventEntity,
  CommandEntity,
  DeviceEntity,
  HomeProfile,
  PowerState,
  SensorEntity,
  SystemDiagnostics,
  TelemetryPoint,
} from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { MOCK_NOW_MS } from '@/data/mocks/scenarios';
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
  const { providers, mockRole, locale } = useAppContext();

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [home, setHome] = React.useState<HomeProfile | null>(null);
  const [devices, setDevices] = React.useState<DeviceEntity[]>([]);
  const [sensors, setSensors] = React.useState<SensorEntity[]>([]);
  const [commands, setCommands] = React.useState<CommandEntity[]>([]);
  const [diagnostics, setDiagnostics] = React.useState<SystemDiagnostics | null>(null);
  const [telemetry, setTelemetry] = React.useState<TelemetryPoint[]>([]);
  const [accessEvents, setAccessEvents] = React.useState<AccessEventEntity[]>([]);

  const loadData = React.useCallback(async () => {
    if (!providers.dataProvider || !providers.faceServiceProvider) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [h, devs, sens, cmds, diag, series, events] = await Promise.all([
        providers.dataProvider.getHomeProfile(),
        providers.dataProvider.getDevices(),
        providers.dataProvider.getSensors(),
        providers.dataProvider.getCommands(),
        providers.dataProvider.getSystemDiagnostics(),
        providers.dataProvider.getTelemetrySeries(6),
        providers.faceServiceProvider.getAccessEvents(),
      ]);
      setHome(h);
      setDevices(devs);
      setSensors(sens);
      setCommands(cmds);
      setDiagnostics(diag);
      setTelemetry(series);
      setAccessEvents(events);
    } catch {
      setError(t('states.errorDescription'));
    } finally {
      setLoading(false);
    }
  }, [providers, t]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Representative state showcase for Phase 1 visual verification (?statePreview=all)
  if (searchParams.get('statePreview') === 'all') {
    return (
      <div className="space-y-6" data-testid="state-preview-showcase">
        <PageHeader title={t('dashboard.title')} description={t('dashboard.simulatedNotice')} />
        <OfflineState />
        <div className="grid gap-4 md:grid-cols-3">
          <LoadingState />
          <EmptyState />
          <ErrorState onRetry={() => void loadData()} />
        </div>
      </div>
    );
  }

  if (!providers.dataProvider) {
    return (
      <ErrorState
        title={t('states.providerUnavailableTitle')}
        description={providers.unavailableReason ?? t('states.providerUnavailableDescription')}
      />
    );
  }

  if (loading) {
    return <LoadingState />;
  }

  if (error || !home || !diagnostics) {
    return <ErrorState description={error ?? undefined} onRetry={() => void loadData()} />;
  }

  const canControl = hasCapability(mockRole, 'CONTROL_DEVICES');
  const espNode = diagnostics.nodes['node-esp32c3-01'];

  const handleRequestPower = async (deviceId: string, power: PowerState) => {
    if (!providers.dataProvider) return;
    await providers.dataProvider.sendDeviceCommand({
      deviceId,
      power,
      clientRequestId: `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
    });
    await loadData();
  };

  const chartData = telemetry.map((pt) => ({
    time: new Date(pt.ts).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    temperatureC: pt.temperatureC,
    humidityPct: pt.humidityPct,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t('dashboard.title')} description={t('dashboard.description')} />

      {/* System status KPI row */}
      <section
        aria-label={t('dashboard.systemStatus')}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('dashboard.gatewayStatus')}</CardTitle>
            <Server className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <StatusBadge status={diagnostics.gateway.status} />
            <p className="text-xs text-muted-foreground">{t('dashboard.simulatedNotice')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('dashboard.esp32Status')}</CardTitle>
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <StatusBadge status={espNode?.status ?? 'UNKNOWN'} />
            <p className="font-mono text-xs text-muted-foreground">XIAO ESP32-C3</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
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

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('dashboard.doorStatus')}</CardTitle>
            <DoorClosed className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <StatusBadge status="UNKNOWN" />
            <p className="text-xs text-muted-foreground">{t('device.readOnlyDoor')}</p>
          </CardContent>
        </Card>
      </section>

      {/* Sensors */}
      <section aria-label={t('dashboard.environmentSection')} className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {t('dashboard.environmentSection')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sensors.map((sensor) => (
            <SensorCard
              key={sensor.sensorId}
              sensor={sensor}
              nowMs={MOCK_NOW_MS}
              staleSeconds={home.settings.staleSeconds}
            />
          ))}
        </div>
      </section>

      {/* Devices */}
      <section aria-label={t('dashboard.devicesSection')} className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">{t('dashboard.devicesSection')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((device) => (
            <DeviceCard
              key={device.deviceId}
              device={device}
              latestCommand={commands.find((c) => c.deviceId === device.deviceId)}
              nowMs={MOCK_NOW_MS}
              staleSeconds={home.settings.staleSeconds}
              canControl={canControl}
              onRequestPower={(id, p) => void handleRequestPower(id, p)}
              onViewDetails={(id) => navigate(`/devices/${id}`)}
            />
          ))}
        </div>
      </section>

      {/* Telemetry chart & Recent activity */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('dashboard.telemetryChartTitle')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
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
                  />
                  <Line
                    type="monotone"
                    dataKey="humidityPct"
                    name={`${t('dashboard.humidity')} (%)`}
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.recentActivity')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {accessEvents.length === 0 ? (
              <EmptyState />
            ) : (
              accessEvents.map((ev) => (
                <div
                  key={ev.eventId}
                  className="space-y-1.5 rounded-md border border-border bg-canvas p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-muted-foreground">
                      {ev.eventId.slice(0, 8)}
                    </span>
                    <StatusBadge
                      status={ev.recognition.result === 'ACCEPTED' ? 'SUCCESS' : 'FAILED'}
                    />
                  </div>
                  <p className="text-secondary-foreground tabular-nums">
                    {formatDateTime(ev.ts, locale)}
                  </p>
                  <p className="text-muted-foreground">
                    Auth: {ev.authorization.result} · Actuator: {ev.actuator.result} · Door:{' '}
                    {ev.doorState.lock}/{ev.doorState.position}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
