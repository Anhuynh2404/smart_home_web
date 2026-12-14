import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PowerState } from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { DeviceCard } from '@/shared/components/DeviceCard';
import { OfflineState } from '@/shared/components/OfflineState';
import { ErrorState } from '@/shared/components/ErrorState';

export function DevicesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mockRole, dataProvider, appData } = useAppContext();
  const [filterType, setFilterType] = React.useState<'ALL' | 'LAMP' | 'FAN' | 'DOOR_LOCK'>('ALL');
  const [actionError, setActionError] = React.useState<string | null>(null);

  if (!dataProvider || !appData) {
    return <ErrorState title={t('states.providerUnavailableTitle')} />;
  }

  const canControl = hasCapability(mockRole, 'CONTROL_DEVICES');
  const { devices, commands, home, diagnostics, nowMs } = appData;

  const filtered = devices.filter((d) => filterType === 'ALL' || d.type === filterType);

  const handleRequestPower = (deviceId: string, power: PowerState) => {
    setActionError(null);
    void dataProvider
      .sendDeviceCommand({
        deviceId,
        power,
        clientRequestId: `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
        actorRole: mockRole,
      })
      .catch((err: unknown) => {
        setActionError(err instanceof Error ? err.message : 'COMMAND_FAILED');
      });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.devices')}
        description={t('devices.pageDescription')}
        actions={
          <select
            aria-label={t('devices.filterByType')}
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as typeof filterType)}
            className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface dark:text-foreground"
          >
            <option value="ALL">{t('common.all')}</option>
            <option value="LAMP">LAMP</option>
            <option value="FAN">FAN</option>
            <option value="DOOR_LOCK">DOOR_LOCK</option>
          </select>
        }
      />

      {(diagnostics.gateway.status !== 'ONLINE' || !diagnostics.gateway.mqttBrokerUp) && (
        <OfflineState />
      )}

      {actionError && (
        <ErrorState
          title={t('devices.commandRejected')}
          description={actionError}
          onRetry={() => setActionError(null)}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((device) => (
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
    </div>
  );
}
