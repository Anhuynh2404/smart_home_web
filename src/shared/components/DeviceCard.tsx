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

  const DeviceIcon = device.type === 'LAMP' ? Lightbulb : device.type === 'FAN' ? Fan : DoorClosed;

  const isPending = sync.syncState === 'PENDING';
  const nextPower: PowerState = device.reportedState.power === 'ON' ? 'OFF' : 'ON';

  return (
    <Card
      className="flex h-full min-w-0 flex-col justify-between overflow-hidden"
      data-testid={`device-card-${device.deviceId}`}
    >
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20">
              <DeviceIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-[15px] font-semibold">{device.name}</CardTitle>
              <p className="font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
                {device.deviceId}
              </p>
            </div>
          </div>
          <StatusBadge status={device.connection} />
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 text-sm">
        {/* Reported state (truth) */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] text-gray-500 dark:text-secondary-foreground">
            {t('device.reportedState')}
          </span>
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

        {/* Desired state (explicitly separated from reportedState) */}
        {device.type !== 'DOOR_LOCK' && device.desiredState?.power && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] text-gray-500 dark:text-secondary-foreground">
              {t('device.desiredState')}
            </span>
            <StatusBadge status={device.desiredState.power} />
          </div>
        )}

        {/* Latest command status */}
        {latestCommand && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] text-gray-500 dark:text-secondary-foreground">
              {t('device.commandStatus')}
            </span>
            <StatusBadge status={latestCommand.status} />
          </div>
        )}

        {/* Stale badge if stale */}
        {sync.isStaleData && device.lastSeen > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] text-gray-500 dark:text-secondary-foreground">
              {t('device.lastSeen')}
            </span>
            <StatusBadge status="STALE" />
          </div>
        )}

        {/* Open-loop honesty note */}
        <div className="flex items-start gap-2 rounded-xl bg-[#F8F9FA] p-3 text-[13px] leading-relaxed text-gray-600 dark:bg-[#18272D] dark:text-secondary-foreground">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1A4D43] dark:text-teal-300"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            {device.type === 'DOOR_LOCK'
              ? t('device.readOnlyDoor')
              : device.reportedState.feedbackMode === 'OPEN_LOOP'
                ? t('device.openLoopNote')
                : t('device.loadSenseNote')}
          </span>
        </div>

        {device.lastSeen > 0 && (
          <p className="text-[13px] text-gray-400 tabular-nums dark:text-muted-foreground">
            {t('device.lastSeen')}: {formatDateTime(device.lastSeen, locale)}
          </p>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4 dark:border-border">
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
          <span className="text-xs font-medium text-gray-400 dark:text-muted-foreground">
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
