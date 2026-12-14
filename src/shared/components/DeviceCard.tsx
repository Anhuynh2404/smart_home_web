import { useTranslation } from 'react-i18next';
import { DoorClosed, Fan, Info, Lightbulb } from 'lucide-react';
import type { CommandEntity, DeviceEntity, Locale, PowerState } from '@/domain/entities';
import { deriveSyncState } from '@/domain/services/stateSync';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { formatDateTime } from '@/shared/utilities/format';

export interface DeviceCardProps {
  device: DeviceEntity;
  latestCommand?: CommandEntity;
  nowMs: number;
  staleSeconds: number;
  canControl: boolean;
  onRequestPower?: (deviceId: string, nextPower: PowerState) => void;
  onViewDetails?: (deviceId: string) => void;
}

export function DeviceCard({
  device,
  latestCommand,
  nowMs,
  staleSeconds,
  canControl,
  onRequestPower,
  onViewDetails,
}: DeviceCardProps) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'vi';
  const sync = deriveSyncState(device, latestCommand, nowMs, staleSeconds);

  const DeviceIcon =
    device.type === 'LAMP' ? Lightbulb : device.type === 'FAN' ? Fan : DoorClosed;

  const isPending = sync.syncState === 'PENDING';
  const nextPower: PowerState = device.reportedState.power === 'ON' ? 'OFF' : 'ON';

  return (
    <Card className="flex flex-col justify-between" data-testid={`device-card-${device.deviceId}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
              <DeviceIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate">{device.name}</CardTitle>
              <p className="font-mono text-xs text-secondary-foreground">{device.deviceId}</p>
            </div>
          </div>
          <StatusBadge status={device.connection} />
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        {/* Reported state (truth) */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-secondary-foreground">{t('device.reportedState')}</span>
          {device.type === 'DOOR_LOCK' ? (
            <StatusBadge
              status={
                device.reportedState.lock === 'LOCKED' || device.reportedState.lock === 'UNLOCKED'
                  ? 'ONLINE'
                  : 'UNKNOWN'
              }
            />
          ) : (
            <StatusBadge status={device.reportedState.power ?? 'UNKNOWN'} />
          )}
        </div>

        {/* Desired state (only for controllable loads, explicitly separated from reportedState) */}
        {device.type !== 'DOOR_LOCK' && device.desiredState?.power && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-secondary-foreground">{t('device.desiredState')}</span>
            <StatusBadge status={device.desiredState.power} />
          </div>
        )}

        {/* Latest command status */}
        {latestCommand && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-secondary-foreground">{t('device.commandStatus')}</span>
            <StatusBadge status={latestCommand.status} />
          </div>
        )}

        {/* Stale badge if stale */}
        {sync.isStaleData && device.lastSeen > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-secondary-foreground">{t('device.lastSeen')}</span>
            <StatusBadge status="STALE" />
          </div>
        )}

        {/* Open-loop honesty note */}
        <div className="flex items-start gap-1.5 rounded-md bg-muted p-2 text-xs text-secondary-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" aria-hidden="true" />
          <span>
            {device.type === 'DOOR_LOCK'
              ? t('device.readOnlyDoor')
              : device.reportedState.feedbackMode === 'OPEN_LOOP'
                ? t('device.openLoopNote')
                : t('device.loadSenseNote')}
          </span>
        </div>

        {device.lastSeen > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums">
            {t('device.lastSeen')}: {formatDateTime(device.lastSeen, locale)}
          </p>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        {device.type !== 'DOOR_LOCK' && device.controllable && canControl ? (
          <Button
            size="sm"
            variant={nextPower === 'ON' ? 'primary' : 'outline'}
            disabled={device.connection !== 'ONLINE' || isPending}
            loading={isPending}
            onClick={() => onRequestPower?.(device.deviceId, nextPower)}
          >
            {nextPower === 'ON' ? t('device.toggleOn') : t('device.toggleOff')}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {device.type === 'DOOR_LOCK' ? t('status.UNKNOWN') : ''}
          </span>
        )}
        {onViewDetails && (
          <Button size="sm" variant="ghost" onClick={() => onViewDetails(device.deviceId)}>
            {t('device.viewDetails')}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
