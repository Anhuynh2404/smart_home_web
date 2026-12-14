import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import type { PowerState } from '@/domain/entities';
import type { SimulationScenario } from '@/domain/contracts/providers';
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
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { formatDateTime } from '@/shared/utilities/format';

export function DeviceDetailPage() {
  const { deviceId } = useParams();
  const { t } = useTranslation();
  const { mockRole, locale, dataProvider, demoController, appData } = useAppContext();
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  if (!dataProvider || !appData) {
    return <ErrorState title={t('states.providerUnavailableTitle')} />;
  }

  const device = appData.devices.find((d) => d.deviceId === deviceId);
  const history = appData.commands.filter((c) => c.deviceId === deviceId);
  const canControl = hasCapability(mockRole, 'CONTROL_DEVICES');

  if (!device) {
    return (
      <ErrorState
        title={t('states.notFoundTitle')}
        description={`Device ${deviceId ?? ''} not found.`}
      />
    );
  }

  const triggerCommand = (power: PowerState, overrideScenario?: SimulationScenario) => {
    setErrorMsg(null);
    const reqId = `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
    if (overrideScenario && demoController) {
      try {
        demoController.sendScenarioCommand({
          deviceId: device.deviceId,
          power,
          clientRequestId: reqId,
          actorRole: mockRole,
          overrideScenario,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'COMMAND_FAILED');
      }
      return;
    }
    void dataProvider
      .sendDeviceCommand({
        deviceId: device.deviceId,
        power,
        clientRequestId: reqId,
        actorRole: mockRole,
      })
      .catch((err: unknown) => {
        setErrorMsg(err instanceof Error ? err.message : 'COMMAND_FAILED');
      });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={device.name}
        description={`${device.deviceId} · ${device.type} · ${device.nodeId}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/devices">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t('nav.devices')}
            </Link>
          </Button>
        }
      />

      {errorMsg && <ErrorState description={errorMsg} onRetry={() => setErrorMsg(null)} />}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('devices.stateSummary')}</CardTitle>
            <CardDescription>
              {device.reportedState.feedbackMode === 'OPEN_LOOP'
                ? t('device.openLoopNote')
                : t('device.loadSenseNote')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">{t('devices.connection')}</span>
              <StatusBadge status={device.connection} />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">{t('device.reportedState')}</span>
              <StatusBadge
                status={
                  device.type === 'DOOR_LOCK'
                    ? 'UNKNOWN'
                    : (device.reportedState.power ?? 'UNKNOWN')
                }
              />
            </div>
            {device.desiredState?.power && (
              <div className="flex justify-between">
                <span className="text-secondary-foreground">{t('device.desiredState')}</span>
                <StatusBadge status={device.desiredState.power} />
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-secondary-foreground">{t('device.feedbackMode')}</span>
              <span className="font-mono text-xs">{device.reportedState.feedbackMode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">{t('device.lastSeen')}</span>
              <span className="tabular-nums text-xs">
                {device.lastSeen > 0
                  ? formatDateTime(device.lastSeen, locale)
                  : t('status.UNKNOWN')}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('devices.commandSimulator')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {device.type === 'DOOR_LOCK' ? (
              <p className="rounded-md bg-muted p-3 text-xs text-secondary-foreground">
                {t('device.readOnlyDoor')}
              </p>
            ) : !canControl ? (
              <p className="rounded-md bg-muted p-3 text-xs text-secondary-foreground">
                {t('states.permissionDeniedDescription')}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => triggerCommand('ON', 'COMMAND_SUCCESS')}>
                  ON (Success)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => triggerCommand('OFF', 'COMMAND_SUCCESS')}
                >
                  OFF (Success)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => triggerCommand('ON', 'COMMAND_TIMEOUT')}
                >
                  Simulate TIMEOUT
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => triggerCommand('ON', 'LATE_ACK')}
                >
                  Simulate LATE_ACK
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => triggerCommand('OFF', 'OUT_OF_ORDER_ACK')}
                >
                  Simulate OUT_OF_ORDER
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => triggerCommand('ON', 'COMMAND_FAILURE')}
                >
                  Simulate FAILED
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('devices.commandHistory')}</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Command ID</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Error</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">Issued At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-border">
                  {history.map((c) => (
                    <tr
                      key={c.commandId}
                      className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                        {c.commandId.slice(0, 12)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">
                        {c.action}({c.params.power})
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-red-600 dark:text-red-400">
                        {c.errorCode ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">v{c.desiredVersion}</td>
                      <td className="px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                        {formatDateTime(c.issuedAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
