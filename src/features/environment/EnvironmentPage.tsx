import * as React from 'react';
import { useTranslation } from 'react-i18next';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { SensorCard } from '@/shared/components/SensorCard';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { formatNumber } from '@/shared/utilities/format';

type TimeRange = '1h' | '24h' | '7d' | '30d';

const RANGE_HOURS: Record<TimeRange, number> = {
  '1h': 1,
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
};

function computeStats(values: number[]): { min: number; max: number; avg: number } | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return { min, max, avg };
}

export function EnvironmentPage() {
  const { t } = useTranslation();
  const { locale, demoController, appData } = useAppContext();
  const [range, setRange] = React.useState<TimeRange>('24h');

  if (!appData) return <EmptyState />;

  const { sensors, telemetrySeries, home, nowMs } = appData;
  const cutoff = nowMs - RANGE_HOURS[range] * 3600_000;
  const filteredSeries = telemetrySeries.filter((p) => p.ts >= cutoff);

  const validTemps = filteredSeries
    .map((p) => p.temperatureC)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const validHums = filteredSeries
    .map((p) => p.humidityPct)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const tempStats = computeStats(validTemps);
  const humStats = computeStats(validHums);

  const chartData = filteredSeries.map((pt) => ({
    label:
      range === '1h' || range === '24h'
        ? new Date(pt.ts).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : new Date(pt.ts).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
            month: '2-digit',
            day: '2-digit',
          }),
    temperatureC: pt.temperatureC ?? null,
    humidityPct: pt.humidityPct ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.environment')}
        description={t('environment.pageDescription')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(['1h', '24h', '7d', '30d'] as TimeRange[]).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={range === r ? 'primary' : 'outline'}
                onClick={() => setRange(r)}
              >
                {r}
              </Button>
            ))}
            {demoController && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => demoController.simulateSensorSample(29.2, 58.4, 'MOTION')}
              >
                {t('environment.simulateSample')}
              </Button>
            )}
          </div>
        }
      />

      {/* Live Sensor Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sensors.map((sensor) => (
          <SensorCard
            key={sensor.sensorId}
            sensor={sensor}
            nowMs={nowMs}
            staleSeconds={home.settings.staleSeconds}
          />
        ))}
      </div>

      {/* Min / Max / Avg derived strictly from valid samples */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {t('dashboard.temperature')} (°C) — {range}
            </CardTitle>
            <CardDescription>{t('environment.validOnlyNote')}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-2 text-center">
            {tempStats ? (
              <>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Min</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(tempStats.min, locale, { maximumFractionDigits: 1 })}°C
                  </p>
                </div>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Avg</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(tempStats.avg, locale, { maximumFractionDigits: 1 })}°C
                  </p>
                </div>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Max</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(tempStats.max, locale, { maximumFractionDigits: 1 })}°C
                  </p>
                </div>
              </>
            ) : (
              <div className="col-span-3">
                <EmptyState />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {t('dashboard.humidity')} (%) — {range}
            </CardTitle>
            <CardDescription>{t('environment.validOnlyNote')}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-2 text-center">
            {humStats ? (
              <>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Min</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(humStats.min, locale, { maximumFractionDigits: 1 })}%
                  </p>
                </div>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Avg</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(humStats.avg, locale, { maximumFractionDigits: 1 })}%
                  </p>
                </div>
                <div className="rounded-md bg-muted p-2">
                  <p className="text-xs text-muted-foreground">Max</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {formatNumber(humStats.max, locale, { maximumFractionDigits: 1 })}%
                  </p>
                </div>
              </>
            ) : (
              <div className="col-span-3">
                <EmptyState />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Separate Temperature & Humidity Charts (connectNulls=false, isAnimationActive=false) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.temperature')} (°C)</CardTitle>
            <CardDescription>{t('environment.missingGapNote')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                  <XAxis dataKey="label" stroke="var(--fg-secondary)" fontSize={12} />
                  <YAxis stroke="var(--fg-secondary)" fontSize={12} unit="°C" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="temperatureC"
                    name={`${t('dashboard.temperature')} (°C)`}
                    stroke="#0D9488"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.humidity')} (%)</CardTitle>
            <CardDescription>{t('environment.missingGapNote')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                  <XAxis dataKey="label" stroke="var(--fg-secondary)" fontSize={12} />
                  <YAxis stroke="var(--fg-secondary)" fontSize={12} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-default)',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="humidityPct"
                    name={`${t('dashboard.humidity')} (%)`}
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
