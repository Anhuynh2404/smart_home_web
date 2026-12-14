import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  Cpu,
  DoorClosed,
  Droplets,
  Fan,
  FlaskConical,
  Lightbulb,
  Maximize2,
  Plus,
  ScanFace,
  Server,
  Thermometer,
  UserX,
  WifiOff,
} from 'lucide-react';
import type { NotificationSeverity, NotificationType, PowerState } from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { deriveSyncState } from '@/domain/services/stateSync';
import { useAppContext } from '@/app/providers/AppContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { LoadingState } from '@/shared/components/LoadingState';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { OfflineState } from '@/shared/components/OfflineState';
import { cn, formatDateTime, formatNumber } from '@/shared/utilities/format';
import {
  CameraRoomPreview,
  WelcomeLineArt,
  type CameraRoomKind,
} from '@/features/dashboard/components/DashboardIllustrations';
import { SlidePowerSwitch } from '@/features/dashboard/components/SlidePowerSwitch';

type ZoneTab = 'ALL' | 'LIVING_ROOM' | 'ENTRYWAY';

interface CameraStripItem {
  id: string;
  kind: CameraRoomKind;
  imageSrc: string;
  labelVi: string;
  labelEn: string;
  badgeText: string;
  isLocalEdge?: boolean;
  route: string;
}

const CAMERA_STRIP_ITEMS: CameraStripItem[] = [
  {
    id: 'cam-entry',
    kind: 'entryway',
    imageSrc: '/demo-cameras/entryway.jpg',
    labelVi: 'Lối vào (Pi 3B Edge)',
    labelEn: 'Entryway (Pi 3B Edge)',
    badgeText: 'DEMO · Local',
    isLocalEdge: true,
    route: '/faces',
  },
  {
    id: 'cam-living',
    kind: 'living',
    imageSrc: '/demo-cameras/living-room.jpg',
    labelVi: 'Phòng khách',
    labelEn: 'Living Room',
    badgeText: 'DEMO',
    route: '/devices',
  },
  {
    id: 'cam-bedroom',
    kind: 'bedroom',
    imageSrc: '/demo-cameras/bedroom.jpg',
    labelVi: 'Phòng ngủ',
    labelEn: 'Bedroom',
    badgeText: 'DEMO',
    route: '/environment',
  },
  {
    id: 'cam-garden',
    kind: 'garden',
    imageSrc: '/demo-cameras/garden.jpg',
    labelVi: 'Sân vườn',
    labelEn: 'Garden Area',
    badgeText: 'DEMO',
    route: '/security',
  },
];

export function OverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { providers, dataProvider, demoController, appData, faceData, mockRole, locale } =
    useAppContext();
  const [zone, setZone] = React.useState<ZoneTab>('ALL');
  const [brokenImages, setBrokenImages] = React.useState<Record<string, boolean>>({});
  const inFlightRef = React.useRef<Set<string>>(new Set());

  if (searchParams.get('statePreview') === 'all') {
    return (
      <div className="space-y-6" data-testid="state-preview-showcase">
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

  const {
    home,
    user,
    devices,
    sensors,
    commands,
    diagnostics,
    telemetrySeries,
    notifications,
    nowMs,
  } = appData;
  const { faceService } = faceData;

  const canControl = hasCapability(mockRole, 'CONTROL_DEVICES');
  const espNode = diagnostics.nodes['node-esp32c3-01'];
  const tempSensor = sensors.find((s) => s.kind === 'TEMPERATURE');
  const humSensor = sensors.find((s) => s.kind === 'HUMIDITY');
  const pirSensor = sensors.find((s) => s.kind === 'MOTION');
  const lampDevice = devices.find((d) => d.type === 'LAMP');
  const fanDevice = devices.find((d) => d.type === 'FAN');
  const doorDevice = devices.find((d) => d.type === 'DOOR_LOCK');

  const isOfflineSystem =
    diagnostics.gateway.status !== 'ONLINE' || !diagnostics.gateway.mqttBrokerUp;
  const unreadNotifs = notifications.filter((n) => !n.read);
  const cleanUserName = user.displayName.replace(/\s*\(Demo\)\s*/i, '').trim() || 'Nguyen An';

  const handleRequestPower = (deviceId: string, power: PowerState) => {
    // Guard against rapid repeated interaction submitting duplicate commands
    if (inFlightRef.current.has(deviceId)) return;
    inFlightRef.current.add(deviceId);
    void dataProvider
      .sendDeviceCommand({
        deviceId,
        power,
        clientRequestId: `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
        actorRole: mockRole,
      })
      .catch(() => {
        // Error surfaced in notifications and audit logs
      })
      .finally(() => {
        inFlightRef.current.delete(deviceId);
      });
  };

  const handleMarkNotifRead = (notificationId: string, targetRoute?: string) => {
    void dataProvider.markNotificationRead(notificationId).finally(() => {
      if (targetRoute) navigate(targetRoute);
    });
  };

  const visibleDevices = devices.filter((d) => {
    if (zone === 'LIVING_ROOM') return d.type === 'LAMP' || d.type === 'FAN';
    if (zone === 'ENTRYWAY') return d.type === 'DOOR_LOCK';
    return true;
  });

  const chartData = telemetrySeries.slice(-10).map((pt) => ({
    time: new Date(pt.ts).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    temperatureC: pt.temperatureC ?? null,
    humidityPct: pt.humidityPct ?? null,
  }));

  const tempDisplay =
    tempSensor?.reading.quality === 'VALID' && tempSensor.reading.value !== undefined
      ? `${formatNumber(tempSensor.reading.value, locale, { maximumFractionDigits: 1 })}°C`
      : t('status.UNKNOWN');
  const humDisplay =
    humSensor?.reading.quality === 'VALID' && humSensor.reading.value !== undefined
      ? `${formatNumber(humSensor.reading.value, locale, { maximumFractionDigits: 0 })}%`
      : t('status.UNKNOWN');
  const pirCount = pirSensor?.reading.state === 'MOTION' ? 1 : 0;

  const passiveHardwareTiles = [
    {
      id: 'hw-dht22',
      zone: 'LIVING_ROOM' as ZoneTab,
      name: 'DHT22 Sensor',
      sub: `${tempDisplay} · ${humDisplay}`,
      status: tempSensor?.reading.quality === 'VALID' ? 'ONLINE' : 'STALE',
      Icon: Thermometer,
      to: '/environment',
    },
    {
      id: 'hw-pir',
      zone: 'ENTRYWAY' as ZoneTab,
      name: 'HC-SR501 PIR',
      sub:
        pirCount > 0
          ? locale === 'vi'
            ? 'Có chuyển động'
            : 'Motion detected'
          : locale === 'vi'
            ? 'Không chuyển động'
            : 'Clear',
      status: pirSensor?.reading.quality === 'VALID' ? 'ONLINE' : 'UNKNOWN',
      Icon: Activity,
      to: '/security',
    },
    {
      id: 'hw-esp32',
      zone: 'LIVING_ROOM' as ZoneTab,
      name: 'XIAO ESP32-C3',
      sub: 'node-esp32c3-01',
      status: espNode?.status ?? 'UNKNOWN',
      Icon: Cpu,
      to: '/diagnostics',
    },
    {
      id: 'hw-pi3b',
      zone: 'ENTRYWAY' as ZoneTab,
      name: 'Pi 3B FaceService',
      sub: faceService.state,
      status: faceService.state === 'RUNNING' ? 'ONLINE' : 'OFFLINE',
      Icon: ScanFace,
      to: '/faces',
    },
  ].filter((item) => zone === 'ALL' || item.zone === zone);

  const featuredNotification = unreadNotifs[0] ?? notifications[0];
  const secondaryNotifications = notifications
    .filter((n) => n.notificationId !== featuredNotification?.notificationId)
    .slice(0, 2);

  const getNotificationVisual = (item: {
    severity: NotificationSeverity;
    type: NotificationType;
  }) => {
    if (
      item.severity === 'CRITICAL' ||
      item.type === 'GATEWAY_OFFLINE' ||
      item.type === 'DEVICE_OFFLINE' ||
      item.type === 'COMMAND_FAILED'
    ) {
      return {
        Icon: WifiOff,
        boxClass:
          'bg-red-50 text-red-600 ring-1 ring-inset ring-red-600/15 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-400/20',
      };
    }
    if (
      item.severity === 'WARNING' ||
      item.type === 'UNKNOWN_PERSON' ||
      item.type === 'SECURITY_ALERT'
    ) {
      return {
        Icon: UserX,
        boxClass:
          'bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/40 dark:text-amber-400 dark:ring-amber-400/20',
      };
    }
    return {
      Icon: FlaskConical,
      boxClass:
        'bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20',
    };
  };

  return (
    <div className="space-y-5">
      {isOfflineSystem && <OfflineState />}

      {/* Desktop 1440px+ 3-Column Bento Grid: 70% Center / 30% Right Panel */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        {/* A. CENTER COLUMN (70%) */}
        <div className="min-w-0 space-y-5">
          {/* Row 1 — Hero Welcome (68%) & Muted Sage Teal System Status (32%) */}
          <div className="grid gap-5 md:grid-cols-[minmax(0,68fr)_minmax(0,32fr)]">
            {/* Welcome Card (Pure White) */}
            <section className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl bg-[#FFFFFF] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all duration-200 dark:border dark:border-border/80 dark:bg-[#131F24] sm:flex-row sm:items-center sm:p-6">
              <div className="min-w-0 flex-1 space-y-3.5">
                <div>
                  <h1 className="truncate text-xl font-bold tracking-[-0.02em] text-gray-900 dark:text-foreground sm:text-2xl">
                    {locale === 'vi' ? `Xin chào, ${cleanUserName}!` : `Hello, ${cleanUserName}!`}
                  </h1>
                  <p className="mt-1 text-[14.5px] leading-relaxed text-gray-500 dark:text-muted-foreground tabular-nums">
                    {locale === 'vi'
                      ? `Không khí trong nhà ổn định · ${tempDisplay} · Độ ẩm ${humDisplay}`
                      : `Indoor air is fresh · ${tempDisplay} · Humidity ${humDisplay}`}
                  </p>
                </div>

                {/* Inline Pill Quick-Toggle for Living Room 12V Fan */}
                {fanDevice && (
                  <div className="inline-flex max-w-full items-center gap-3 rounded-xl bg-[#F8F9FA] px-3.5 py-2.5 dark:border dark:border-border/60 dark:bg-[#18272D]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#1A4D43] text-white">
                      <Fan className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="truncate text-[14px] font-semibold text-gray-900 dark:text-foreground">
                      {fanDevice.name}:{' '}
                      <span className="font-medium text-gray-500 dark:text-muted-foreground">
                        {fanDevice.reportedState.power === 'ON'
                          ? locale === 'vi'
                            ? 'Đang bật'
                            : 'Turned ON'
                          : locale === 'vi'
                            ? 'Đang tắt'
                            : 'Turned OFF'}
                      </span>
                    </span>
                    {canControl && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={fanDevice.reportedState.power === 'ON'}
                        aria-label={`${fanDevice.name} quick toggle`}
                        disabled={fanDevice.connection !== 'ONLINE'}
                        onClick={() =>
                          handleRequestPower(
                            fanDevice.deviceId,
                            fanDevice.reportedState.power === 'ON' ? 'OFF' : 'ON'
                          )
                        }
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-[6px] p-0.5 transition-all duration-200 ease-out disabled:opacity-40',
                          fanDevice.reportedState.power === 'ON'
                            ? 'bg-[#D6ECE7] dark:bg-[#1E443C]'
                            : 'bg-[#E5E7EB] dark:bg-[#263840]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-5 w-5 transform rounded-[5px] shadow-sm transition-transform duration-200 ease-out',
                            fanDevice.reportedState.power === 'ON'
                              ? 'translate-x-5 bg-[#1A4D43] dark:bg-[#2D8A78]'
                              : 'translate-x-0 bg-white dark:bg-[#9CB0B5]'
                          )}
                        />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Minimalist Flat Line-Art Illustration */}
              <div className="hidden shrink-0 text-foreground sm:block">
                <WelcomeLineArt className="h-28 w-44" />
              </div>
            </section>

            {/* System Status Card (#587A75 Muted Sage Teal, Crisp White Text) */}
            <section className="flex min-w-0 flex-col justify-between rounded-2xl bg-[#587A75] p-5 text-white shadow-[0_4px_20px_rgba(0,0,0,0.05)] transition-all duration-200 dark:bg-[#3F635D] sm:p-6">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white">
                    <Server className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-semibold tracking-[-0.02em] text-white">
                    {t('dashboard.systemStatus')}
                  </h2>
                </div>
                <p className="text-[13.5px] leading-relaxed text-white/90">
                  ESP32-C3: <strong className="text-white">{espNode?.status ?? 'UNKNOWN'}</strong> ·
                  Pi 3B: <strong className="text-white">{diagnostics.gateway.status}</strong> ·
                  FaceService: <strong className="text-white">{faceService.state}</strong>
                </p>
              </div>

              <Link
                to="/diagnostics"
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold text-gray-900 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-gray-50"
              >
                {locale === 'vi' ? 'Chẩn đoán hệ thống' : 'System Diagnostics'}
              </Link>
            </section>
          </div>

          {/* Row 2 — Live Camera Monitoring Strip (4-column photorealistic demo previews, 16:10) */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CAMERA_STRIP_ITEMS.map((cam) => (
              <Link
                key={cam.id}
                to={cam.route}
                className="group relative aspect-[16/10] overflow-hidden rounded-xl bg-[#1F2937] shadow-[0_4px_16px_rgba(0,0,0,0.06)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-floating"
              >
                {brokenImages[cam.id] ? (
                  <CameraRoomPreview kind={cam.kind} />
                ) : (
                  <img
                    src={cam.imageSrc}
                    alt={locale === 'vi' ? cam.labelVi : cam.labelEn}
                    loading="lazy"
                    onError={() => setBrokenImages((prev) => ({ ...prev, [cam.id]: true }))}
                    className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                )}

                {/* Top-left Live / Local translucent pill */}
                <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 animate-pulse rounded-full',
                      cam.isLocalEdge ? 'bg-emerald-400' : 'bg-amber-400'
                    )}
                  />
                  {cam.badgeText}
                </span>
                <span className="sr-only">
                  {locale === 'vi'
                    ? 'Ảnh tĩnh mô phỏng, không phải camera thật'
                    : 'Static simulated image, not a real camera'}
                </span>

                {/* Top-right subtle expand icon */}
                <span
                  aria-hidden="true"
                  className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/45 text-white/95 backdrop-blur-sm transition-colors group-hover:bg-black/70"
                >
                  <Maximize2 className="h-3 w-3" />
                </span>

                {/* Bottom smooth dark gradient + crisp centered white room label */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 pb-2.5 pt-8 text-center">
                  <p className="truncate text-xs font-semibold tracking-wide text-white drop-shadow-sm">
                    {locale === 'vi' ? cam.labelVi : cam.labelEn}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-wider text-white/75">
                    {locale === 'vi'
                      ? 'Ảnh mô phỏng · không phải camera thật'
                      : 'Simulated preview · not a real camera'}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {/* Row 3 — Unified Control & Telemetry Card (Single Large Pure White Card) */}
          <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:border dark:border-border/80 dark:bg-[#131F24] sm:p-6">
            {/* Top Bar: Room Filter Tabs (Left) + Inline Circular Telemetry Badges (Right) */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ['ALL', locale === 'vi' ? 'Tất cả' : 'All'],
                    ['LIVING_ROOM', locale === 'vi' ? 'Phòng khách' : 'Living Room'],
                    ['ENTRYWAY', locale === 'vi' ? 'Lối vào' : 'Entryway'],
                  ] as [ZoneTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setZone(id)}
                    className={cn(
                      'rounded-[8px] px-4 py-1.5 text-xs font-semibold transition-all duration-200 ease-out',
                      zone === id
                        ? 'bg-[#1A4D43] text-white shadow-sm dark:bg-[#2D8A78]'
                        : 'bg-[#F5F7F8] text-[#4B5563] hover:bg-[#E9EEF0] hover:text-[#111827] dark:bg-[#18272D] dark:text-muted-foreground dark:hover:text-foreground'
                    )}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title={
                    locale === 'vi'
                      ? 'Chưa khả dụng: MVP chỉ hỗ trợ phần cứng đã xác nhận'
                      : 'Unavailable: MVP supports confirmed hardware only'
                  }
                  className="inline-flex cursor-not-allowed items-center gap-1 rounded-[8px] bg-[#F5F7F8] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] opacity-70 dark:bg-[#18272D]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === 'vi' ? 'Thêm' : 'Add More'}</span>
                </button>
              </div>

              {/* Compact Circular #1A4D43 Inline Telemetry Badges */}
              <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold text-foreground tabular-nums">
                <Link
                  to="/environment"
                  className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1A4D43] text-white dark:bg-[#2D8A78]">
                    <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{tempDisplay}</span>
                </Link>

                <Link
                  to="/environment"
                  className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1A4D43] text-white dark:bg-[#2D8A78]">
                    <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{humDisplay}</span>
                </Link>

                <Link
                  to="/security"
                  className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1A4D43] text-white dark:bg-[#2D8A78]">
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>PIR: {pirCount}</span>
                </Link>

                <Link
                  to="/notifications"
                  className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1A4D43] text-white dark:bg-[#2D8A78]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    {unreadNotifs.length} {locale === 'vi' ? 'Cảnh báo' : 'Alerts'}
                  </span>
                </Link>
              </div>
            </div>

            {/* Bottom Split: 65% Device Control Grid (Left) / 35% Tips & Spline Chart (Right) */}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
              {/* Left: Soft Gray Inner Tray holding Pure White Elevated Device Cards (Exact Reference Pattern!) */}
              <div className="min-w-0 rounded-2xl bg-[#F5F7F8] p-4 dark:bg-[#16242A]">
                <div className="mb-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-foreground">
                      {locale === 'vi' ? 'Thiết bị' : "Device's"}
                    </span>
                    <ChevronRight
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="text-muted-foreground">
                      {visibleDevices.length} {locale === 'vi' ? 'chính' : 'core'} ·{' '}
                      {passiveHardwareTiles.length} {locale === 'vi' ? 'cảm biến/node' : 'nodes'}
                    </span>
                  </div>
                  <Link
                    to="/devices"
                    className="inline-flex items-center gap-0.5 text-xs font-semibold text-foreground transition-colors hover:text-[#1A4D43] dark:hover:text-[#2D8A78]"
                  >
                    <span>{locale === 'vi' ? 'Xem thêm' : 'More'}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Pure White Device Tiles inside the soft gray tray */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {visibleDevices.map((device) => {
                    const latestCmd = commands.find((c) => c.deviceId === device.deviceId);
                    const sync = deriveSyncState(
                      device,
                      latestCmd,
                      nowMs,
                      home.settings.staleSeconds
                    );
                    const isPending = sync.syncState === 'PENDING';
                    const isOn = device.reportedState.power === 'ON';
                    const nextPower: PowerState = isOn ? 'OFF' : 'ON';
                    const Icon =
                      device.type === 'LAMP' ? Lightbulb : device.type === 'FAN' ? Fan : DoorClosed;
                    const shortName = device.name.replace(' 12V ', ' ');

                    return (
                      <div
                        key={device.deviceId}
                        data-testid={`device-card-${device.deviceId}`}
                        data-reported-power={device.reportedState.power ?? 'UNKNOWN'}
                        data-sync-state={sync.syncState}
                        className="flex min-w-0 flex-col justify-between rounded-xl bg-[#FFFFFF] p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.06)] dark:border dark:border-border/60 dark:bg-[#1D2E35]"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#F1F5F6] text-[#1A4D43] dark:bg-[#253B44] dark:text-[#7DD3C0]">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span
                              className={cn(
                                'h-2 w-2 rounded-full',
                                device.connection === 'ONLINE' ? 'bg-success' : 'bg-[#C81E1E]'
                              )}
                              title={device.connection}
                            />
                          </div>

                          <div>
                            <button
                              type="button"
                              onClick={() => navigate(`/devices/${device.deviceId}`)}
                              className="line-clamp-1 text-left text-[12px] font-bold text-foreground transition-colors hover:text-[#1A4D43]"
                            >
                              {shortName}
                            </button>
                            <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground">
                              {device.type === 'DOOR_LOCK'
                                ? `MVP · ${device.reportedState.lock ?? 'UNKNOWN'}`
                                : `${device.reportedState.feedbackMode} · ${
                                    isOn
                                      ? locale === 'vi'
                                        ? 'Đang bật'
                                        : 'ON'
                                      : locale === 'vi'
                                        ? 'Đang tắt'
                                        : 'OFF'
                                  }`}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3.5">
                          {device.type === 'DOOR_LOCK' ? (
                            <SlidePowerSwitch
                              isOn={false}
                              readOnlyLock
                              ariaLabel={`${device.name} read-only`}
                            />
                          ) : canControl ? (
                            <SlidePowerSwitch
                              isOn={isOn}
                              loading={isPending}
                              disabled={device.connection !== 'ONLINE'}
                              ariaLabel={device.name}
                              onToggle={() => handleRequestPower(device.deviceId, nextPower)}
                            />
                          ) : (
                            <StatusBadge status={device.reportedState.power ?? 'UNKNOWN'} />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Confirmed Sensor / Edge Hardware Tiles */}
                  {passiveHardwareTiles.map((hw) => (
                    <Link
                      key={hw.id}
                      to={hw.to}
                      className="flex flex-col justify-between rounded-xl bg-[#FFFFFF] p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.06)] dark:border dark:border-border/60 dark:bg-[#1D2E35]"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#F1F5F6] text-[#1A4D43] dark:bg-[#253B44] dark:text-[#7DD3C0]">
                            <hw.Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span
                            className={cn(
                              'h-2 w-2 rounded-full',
                              hw.status === 'ONLINE' ? 'bg-success' : 'bg-amber-500'
                            )}
                          />
                        </div>
                        <div>
                          <p className="truncate text-[12px] font-bold text-foreground">
                            {hw.name}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground tabular-nums">
                            {hw.sub}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3.5 flex h-8 items-center justify-between rounded-[8px] bg-[#EEF1F3] px-2.5 text-[10px] font-bold text-[#4B5563] dark:bg-[#22353D] dark:text-muted-foreground">
                        <span>{hw.status}</span>
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Right: Daily Operational Note + Smooth Bezier Spline Area Chart */}
              <div className="flex min-w-0 flex-col justify-between gap-4">
                <div className="rounded-xl bg-[#F5F7F8] p-4 dark:bg-[#16242A]">
                  <p className="text-[14.5px] font-semibold text-gray-900 dark:text-foreground">
                    {locale === 'vi'
                      ? 'Ghi chú vận hành (OPEN_LOOP)'
                      : 'Operational Tip (OPEN_LOOP)'}
                  </p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-500 dark:text-muted-foreground">
                    {t('device.openLoopNote')}
                  </p>
                </div>

                <div className="flex flex-1 flex-col justify-between rounded-xl bg-[#F5F7F8] p-4 dark:bg-[#16242A]">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[14.5px] font-semibold text-gray-900 dark:text-foreground">
                      {locale === 'vi' ? 'Xu hướng nhiệt độ & độ ẩm' : 'Temperature & Humidity'}
                    </p>
                    <Link
                      to="/environment"
                      className="text-[13px] font-semibold text-[#1A4D43] hover:underline dark:text-[#7DD3C0]"
                    >
                      24h
                    </Link>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={chartData}
                        margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="smarthomeTealArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1A4D43" stopOpacity={0.26} />
                            <stop offset="95%" stopColor="#1A4D43" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border-default)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="time"
                          stroke="var(--fg-muted)"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="var(--fg-muted)"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--bg-elevated)',
                            border: 'none',
                            borderRadius: '10px',
                            boxShadow: 'var(--shadow-floating)',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="temperatureC"
                          name={`${t('dashboard.temperature')} (°C)`}
                          stroke="#1A4D43"
                          strokeWidth={2.5}
                          fill="url(#smarthomeTealArea)"
                          activeDot={{ r: 5, fill: '#FFFFFF', stroke: '#1A4D43', strokeWidth: 2.5 }}
                          connectNulls={false}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* B. RIGHT PANEL COLUMN (30%) */}
        <div className="min-w-0 space-y-5">
          {/* Top Card — Thông báo (Handcrafted SaaS/IoT Notification Cards) */}
          <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:border dark:border-border/80 dark:bg-[#131F24] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-gray-900 dark:text-foreground">
                  {t('nav.notifications')}
                </h2>
                {unreadNotifs.length > 0 && (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-600 ring-1 ring-inset ring-red-600/15 dark:bg-red-950/40 dark:text-red-400">
                    {unreadNotifs.length}
                  </span>
                )}
              </div>
              <Link
                to="/notifications"
                aria-label={t('nav.notifications')}
                className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-3">
              {/* Featured Actionable Notification Card (Soft pastel icon + Primary/Secondary hierarchy; NO remote door unlock per SYS-FR-017) */}
              {featuredNotification &&
                (() => {
                  const { Icon, boxClass } = getNotificationVisual(featuredNotification);
                  return (
                    <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4 transition-colors duration-200 hover:bg-gray-50 dark:border-border/70 dark:bg-[#18272D] dark:hover:bg-[#1D2E35]">
                      <div className="flex items-start gap-3.5">
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            boxClass
                          )}
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold leading-snug text-gray-900 dark:text-foreground">
                            {t(featuredNotification.titleKey)}
                          </p>
                          <p className="mt-1 text-[14px] leading-relaxed text-gray-600 dark:text-secondary-foreground">
                            {t(featuredNotification.bodyKey)}
                          </p>
                          <p className="mt-1.5 text-[13px] font-medium text-gray-400 tabular-nums dark:text-muted-foreground">
                            {formatDateTime(featuredNotification.createdAt, locale)}
                          </p>

                          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkNotifRead(
                                  featuredNotification.notificationId,
                                  '/security'
                                )
                              }
                              className="rounded-lg bg-[#1A4D43] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#143D35] dark:bg-[#2D8A78] dark:hover:bg-[#247364]"
                            >
                              {locale === 'vi' ? 'Kiểm tra' : 'Inspect'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkNotifRead(featuredNotification.notificationId)
                              }
                              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-border dark:bg-[#131F24] dark:text-gray-200 dark:hover:bg-muted"
                            >
                              {locale === 'vi' ? 'Bỏ qua' : 'Dismiss'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* Secondary Alert Rows with Soft-Tinted Pastel Icon Containers */}
              {secondaryNotifications.map((n) => {
                const { Icon, boxClass } = getNotificationVisual(n);
                return (
                  <Link
                    key={n.notificationId}
                    to="/notifications"
                    className="flex items-start gap-3.5 rounded-2xl border border-gray-100 bg-gray-50/70 p-4 transition-colors duration-200 hover:bg-gray-50 dark:border-border/70 dark:bg-[#18272D] dark:hover:bg-[#1D2E35]"
                  >
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        boxClass
                      )}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold leading-snug text-gray-900 dark:text-foreground">
                        {t(n.titleKey)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-gray-600 dark:text-secondary-foreground">
                        {t(n.bodyKey)}
                      </p>
                      <p className="mt-1.5 text-[13px] font-medium text-gray-400 tabular-nums dark:text-muted-foreground">
                        {formatDateTime(n.createdAt, locale)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Bottom Card — Thiết bị & Phần cứng (Equipment & Status) */}
          <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:border dark:border-border/80 dark:bg-[#131F24] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-gray-900 dark:text-foreground">
                {locale === 'vi' ? 'Thiết bị & Phần cứng' : 'Equipment'}
              </h2>
              <span className="text-[13.5px] font-medium text-gray-500 dark:text-muted-foreground">
                {locale === 'vi' ? 'Trạng thái' : 'Status'}
              </span>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-border/60">
              {[lampDevice, fanDevice].filter(Boolean).map((dev) => {
                if (!dev) return null;
                const isOn = dev.reportedState.power === 'ON';
                const Icon = dev.type === 'LAMP' ? Lightbulb : Fan;
                return (
                  <div
                    key={dev.deviceId}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50/80 text-[#1A4D43] ring-1 ring-inset ring-teal-700/10 dark:bg-[#18272D] dark:text-[#7DD3C0] dark:ring-teal-400/15">
                        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold text-gray-900 dark:text-foreground">
                          {dev.name}
                        </p>
                        <p className="truncate text-[13px] text-gray-500 dark:text-muted-foreground">
                          {dev.nodeId} · {dev.reportedState.feedbackMode}
                        </p>
                      </div>
                    </div>

                    {canControl ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOn}
                        aria-label={`Quick toggle ${dev.name}`}
                        disabled={dev.connection !== 'ONLINE'}
                        onClick={() => handleRequestPower(dev.deviceId, isOn ? 'OFF' : 'ON')}
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-[6px] p-0.5 transition-all duration-200 ease-out disabled:opacity-40',
                          isOn ? 'bg-[#D6ECE7] dark:bg-[#1E443C]' : 'bg-[#E5E7EB] dark:bg-[#263840]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-5 w-5 transform rounded-[5px] shadow-sm transition-transform duration-200 ease-out',
                            isOn
                              ? 'translate-x-5 bg-[#1A8F7D] dark:bg-[#2D8A78]'
                              : 'translate-x-0 bg-white dark:bg-[#9CB0B5]'
                          )}
                        />
                      </button>
                    ) : (
                      <StatusBadge status={dev.reportedState.power ?? 'UNKNOWN'} />
                    )}
                  </div>
                );
              })}

              {/* XIAO ESP32-C3 */}
              <div className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50/80 text-[#1A4D43] ring-1 ring-inset ring-teal-700/10 dark:bg-[#18272D] dark:text-[#7DD3C0] dark:ring-teal-400/15">
                    <Cpu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-gray-900 dark:text-foreground">
                      XIAO ESP32-C3
                    </p>
                    <p className="truncate text-[13px] text-gray-500 dark:text-muted-foreground">
                      node-esp32c3-01
                    </p>
                  </div>
                </div>
                <StatusBadge status={espNode?.status ?? 'UNKNOWN'} />
              </div>

              {/* Front Door Lock (Read-only per SYS-FR-017) */}
              <div className="flex items-center justify-between gap-3 py-3.5 pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50/80 text-[#1A4D43] ring-1 ring-inset ring-teal-700/10 dark:bg-[#18272D] dark:text-[#7DD3C0] dark:ring-teal-400/15">
                    <DoorClosed className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-gray-900 dark:text-foreground">
                      {doorDevice?.name ?? 'Front Door Lock'}
                    </p>
                    <p className="truncate text-[13px] text-gray-500 dark:text-muted-foreground">
                      {locale === 'vi' ? 'Chỉ xem (MVP)' : 'Read-only (MVP)'}
                    </p>
                  </div>
                </div>
                <StatusBadge status="UNKNOWN" />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
