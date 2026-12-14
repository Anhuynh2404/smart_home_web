import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, AlertTriangle, DoorClosed, ScanFace, Shield, ShieldAlert } from 'lucide-react';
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
import { Button } from '@/shared/components/Button';
import { formatDateTime } from '@/shared/utilities/format';

export function SecurityPage() {
  const { t } = useTranslation();
  const { mockRole, locale, demoController, appData, faceData } = useAppContext();

  if (!hasCapability(mockRole, 'VIEW_SECURITY')) {
    return (
      <Card data-testid="permission-denied-view">
        <CardHeader>
          <div className="flex items-center gap-2 text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <CardTitle>{t('states.permissionDeniedTitle')}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-secondary-foreground">
            {t('states.permissionDeniedDescription')}
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/">{t('states.backToOverview')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!appData || !faceData) return null;
  const { devices, sensors, diagnostics } = appData;
  const { accessEvents, cooldownActive } = faceData;
  const door = devices.find((d) => d.type === 'DOOR_LOCK');
  const pir = sensors.find((s) => s.kind === 'MOTION');

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.security')}
        description={t('security.pageDescription')}
        actions={
          demoController ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => demoController.triggerSimulatedRecognition(true)}
              >
                {t('security.simulateAccepted')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => demoController.triggerSimulatedRecognition(false)}
              >
                {t('security.simulateRejected')}
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Hardware limitation & no remote unlock notice */}
      <div className="flex items-start gap-3.5 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-4 text-sm text-gray-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-foreground">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 text-amber-700 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/60 dark:text-amber-400">
          <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-[15px] font-semibold text-amber-900 dark:text-amber-300">
            {t('device.readOnlyDoor')}
          </p>
          <p className="text-[14px] leading-relaxed text-amber-800/90 dark:text-secondary-foreground">
            {t('security.hardwareLimitationNote')}
          </p>
        </div>
      </div>

      {/* Security Zone Camera Previews (Matching Overview style; strictly non-biometric demo photos) */}
      <div className="grid gap-4 md:grid-cols-2">
        {[
          {
            src: '/demo-cameras/entryway.jpg',
            label: locale === 'vi' ? 'Lối vào chính (Pi 3B Edge)' : 'Main Entryway (Pi 3B Edge)',
            badge: 'DEMO · Local',
            local: true,
          },
          {
            src: '/demo-cameras/garden.jpg',
            label: locale === 'vi' ? 'Khu vực sân vườn' : 'Garden Perimeter',
            badge: 'DEMO',
            local: false,
          },
        ].map((cam) => (
          <div
            key={cam.src}
            className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-[#1F2937] shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
          >
            <img
              src={cam.src}
              alt={cam.label}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
              <span
                className={
                  cam.local
                    ? 'h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400'
                    : 'h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400'
                }
              />
              {cam.badge}
            </span>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-4 pb-3 pt-10">
              <p className="text-sm font-semibold text-white">{cam.label}</p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-white/75">
                {locale === 'vi'
                  ? 'Ảnh mô phỏng · không phải camera thật'
                  : 'Simulated preview · not a real camera'}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Independent security state tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-[14.5px] font-semibold">
              {t('security.doorPosition')}
            </CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <DoorClosed className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <StatusBadge
              status={door?.reportedState.position === 'UNKNOWN' ? 'UNKNOWN' : 'ONLINE'}
            />
            <p className="font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
              {door?.reportedState.position ?? 'UNKNOWN'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-[14.5px] font-semibold">{t('security.lockState')}</CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <Shield className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <StatusBadge status={door?.reportedState.lock === 'UNKNOWN' ? 'UNKNOWN' : 'ONLINE'} />
            <p className="font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
              {door?.reportedState.lock ?? 'UNKNOWN'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-[14.5px] font-semibold">
              {t('dashboard.faceServiceStatus')}
            </CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <ScanFace className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={diagnostics.faceService.state} />
            {cooldownActive && <StatusBadge status="WARNING" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-[14.5px] font-semibold">HC-SR501 PIR</CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/40 dark:text-amber-400">
              <Activity className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <StatusBadge status={pir?.reading.state === 'MOTION' ? 'WARNING' : 'ONLINE'} />
            <p className="font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
              {pir?.reading.state ?? 'UNKNOWN'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 5-Fact Independent Recognition & Access Events */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>{t('security.recentEvents')}</CardTitle>
            <CardDescription>{t('security.fiveFactsNote')}</CardDescription>
          </div>
          <Link
            to="/access"
            className="text-sm font-medium text-[#1A4D43] hover:underline dark:text-teal-300"
          >
            {t('nav.access')}
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
            <table className="w-full text-left text-[13.5px]">
              <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">1. Recognition</th>
                  <th className="px-4 py-3">2. Authorization</th>
                  <th className="px-4 py-3">3. Actuator</th>
                  <th className="px-4 py-3">4. Door Position</th>
                  <th className="px-4 py-3">5. Lock State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-border">
                {accessEvents.slice(0, 8).map((ev) => (
                  <tr
                    key={ev.eventId}
                    className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                      {formatDateTime(ev.ts, locale)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          status={ev.recognition.result === 'ACCEPTED' ? 'SUCCESS' : 'FAILED'}
                        />
                        <span className="font-mono text-xs text-gray-500 dark:text-muted-foreground">
                          ({ev.recognition.reason})
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">{ev.authorization.result}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{ev.actuator.result}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{ev.doorState.position}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{ev.doorState.lock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
