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
    sensor.kind === 'TEMPERATURE'
      ? Thermometer
      : sensor.kind === 'HUMIDITY'
        ? Droplets
        : Activity;

  const unitLabel = sensor.unit === 'C' ? '°C' : sensor.unit === 'PERCENT' ? '%' : '';

  const renderPrimaryValue = () => {
    if (quality === 'INVALID') {
      return <span className="text-base font-semibold text-danger">{t('sensor.invalidReading')}</span>;
    }
    if (quality === 'UNKNOWN') {
      return (
        <span className="text-base font-semibold text-muted-foreground">
          {t('sensor.unavailableReading')}
        </span>
      );
    }
    if (sensor.kind === 'MOTION') {
      return (
        <span className="text-xl font-semibold">
          {state === 'MOTION' ? t('sensor.motionDetected') : t('sensor.motionClear')}
        </span>
      );
    }
    if (value === undefined) {
      return (
        <span className="text-base font-semibold text-muted-foreground">
          {t('sensor.unavailableReading')}
        </span>
      );
    }
    return (
      <span className={cn('text-3xl font-semibold tabular-nums', stale && 'opacity-60')}>
        {formatNumber(value, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        <span className="ml-1 text-lg font-normal text-secondary-foreground">{unitLabel}</span>
      </span>
    );
  };

  return (
    <Card data-testid={`sensor-card-${sensor.sensorId}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-sm">{sensor.name}</CardTitle>
              <p className="font-mono text-xs text-muted-foreground">{sensor.model}</p>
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
          <p className="text-xs text-warning">{t('sensor.staleWarning')}</p>
        )}
        <p className="text-xs text-muted-foreground tabular-nums">
          {t('sensor.measuredAt')}:{' '}
          {measuredAt ? formatDateTime(measuredAt, locale) : t('status.UNKNOWN')}
        </p>
      </CardContent>
    </Card>
  );
}
