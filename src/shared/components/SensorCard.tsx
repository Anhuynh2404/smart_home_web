import { useTranslation } from 'react-i18next';
import { Activity, Droplets, Thermometer } from 'lucide-react';
import type { Locale, SensorEntity } from '@/domain/entities';
import { isStale } from '@/domain/services/staleData';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { cn, formatDateTime, formatNumber } from '@/shared/utilities/format';

export interface SensorCardProps {
  sensor: SensorEntity;
  nowMs: number;
  staleSeconds: number;
}

export function SensorCard({ sensor, nowMs, staleSeconds }: SensorCardProps) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'vi';
  const stale = isStale(sensor.lastSeen, nowMs, staleSeconds);
  const { quality, value, state, measuredAt } = sensor.reading;

  const Icon =
    sensor.kind === 'TEMPERATURE' ? Thermometer : sensor.kind === 'HUMIDITY' ? Droplets : Activity;

  const unitLabel = sensor.unit === 'C' ? '°C' : sensor.unit === 'PERCENT' ? '%' : '';

  const renderPrimaryValue = () => {
    if (quality === 'INVALID') {
      return (
        <span className="text-base font-semibold text-red-600 dark:text-red-400">
          {t('sensor.invalidReading')}
        </span>
      );
    }
    if (quality === 'UNKNOWN') {
      return (
        <span className="text-base font-semibold text-gray-400 dark:text-muted-foreground">
          {t('sensor.unavailableReading')}
        </span>
      );
    }
    if (sensor.kind === 'MOTION') {
      return (
        <span className="text-xl font-semibold text-gray-900 dark:text-foreground">
          {state === 'MOTION' ? t('sensor.motionDetected') : t('sensor.motionClear')}
        </span>
      );
    }
    if (value === undefined) {
      return (
        <span className="text-base font-semibold text-gray-400 dark:text-muted-foreground">
          {t('sensor.unavailableReading')}
        </span>
      );
    }
    return (
      <span
        className={cn(
          'text-3xl font-semibold tracking-tight text-gray-900 tabular-nums dark:text-foreground',
          stale && 'opacity-60'
        )}
      >
        {formatNumber(value, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        <span className="ml-1 text-lg font-normal text-gray-500 dark:text-secondary-foreground">
          {unitLabel}
        </span>
      </span>
    );
  };

  return (
    <Card
      className="flex h-full flex-col justify-between"
      data-testid={`sensor-card-${sensor.sensorId}`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20">
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-[15px] font-semibold">{sensor.name}</CardTitle>
              <p className="font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
                {sensor.model}
              </p>
            </div>
          </div>
          {quality === 'INVALID' ? (
            <StatusBadge status="FAILED" />
          ) : stale ? (
            <StatusBadge status="STALE" />
          ) : quality === 'UNKNOWN' ? (
            <StatusBadge status="UNKNOWN" />
          ) : (
            <StatusBadge status="ONLINE" />
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
        <div className="py-1">{renderPrimaryValue()}</div>
        {stale && quality === 'VALID' && (
          <p className="text-[13px] font-medium text-amber-600 dark:text-amber-400">
            {t('sensor.staleWarning')}
          </p>
        )}
        <p className="text-[13px] text-gray-400 tabular-nums dark:text-muted-foreground">
          {t('sensor.measuredAt')}:{' '}
          {measuredAt ? formatDateTime(measuredAt, locale) : t('status.UNKNOWN')}
        </p>
      </CardContent>
    </Card>
  );
}
