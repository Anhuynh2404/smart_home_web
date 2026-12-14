import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, DoorClosed, ScanFace, Shield, ShieldAlert } from 'lucide-react';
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
      <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-bg p-3.5 text-xs text-foreground">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-semibold text-warning">{t('device.readOnlyDoor')}</p>
          <p>{t('security.hardwareLimitationNote')}</p>
        </div>
      </div>

      {/* Independent security state tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs">{t('security.doorPosition')}</CardTitle>
            <DoorClosed className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <StatusBadge
              status={door?.reportedState.position === 'UNKNOWN' ? 'UNKNOWN' : 'ONLINE'}
            />
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {door?.reportedState.position ?? 'UNKNOWN'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs">{t('security.lockState')}</CardTitle>
            <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <StatusBadge status={door?.reportedState.lock === 'UNKNOWN' ? 'UNKNOWN' : 'ONLINE'} />
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {door?.reportedState.lock ?? 'UNKNOWN'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs">{t('dashboard.faceServiceStatus')}</CardTitle>
            <ScanFace className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <StatusBadge status={diagnostics.faceService.state} />
            {cooldownActive && <StatusBadge status="WARNING" className="ml-1" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs">HC-SR501 PIR</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusBadge status={pir?.reading.state === 'MOTION' ? 'WARNING' : 'ONLINE'} />
            <p className="mt-1 font-mono text-xs text-muted-foreground">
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
          <Link to="/access" className="text-xs font-medium text-primary hover:underline">
            {t('nav.access')}
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-secondary-foreground">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">1. Recognition</th>
                  <th className="py-2 pr-3">2. Authorization</th>
                  <th className="py-2 pr-3">3. Actuator</th>
                  <th className="py-2 pr-3">4. Door Position</th>
                  <th className="py-2">5. Lock State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {accessEvents.slice(0, 8).map((ev) => (
                  <tr key={ev.eventId}>
                    <td className="py-2 pr-3 tabular-nums">{formatDateTime(ev.ts, locale)}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge
                        status={ev.recognition.result === 'ACCEPTED' ? 'SUCCESS' : 'FAILED'}
                      />{' '}
                      <span className="font-mono text-muted-foreground">
                        ({ev.recognition.reason})
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{ev.authorization.result}</td>
                    <td className="py-2 pr-3 font-mono">{ev.actuator.result}</td>
                    <td className="py-2 pr-3 font-mono">{ev.doorState.position}</td>
                    <td className="py-2 font-mono">{ev.doorState.lock}</td>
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
