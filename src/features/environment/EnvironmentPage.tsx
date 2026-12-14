import * as React from 'react';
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
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Min
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
                    {formatNumber(tempStats.min, locale, { maximumFractionDigits: 1 })}°C
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Avg
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
                    {formatNumber(tempStats.avg, locale, { maximumFractionDigits: 1 })}°C
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Max
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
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
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Min
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
                    {formatNumber(humStats.min, locale, { maximumFractionDigits: 1 })}%
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Avg
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
                    {formatNumber(humStats.avg, locale, { maximumFractionDigits: 1 })}%
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F9FA] p-3 dark:bg-[#18272D]">
                  <p className="text-xs font-medium text-gray-500 dark:text-muted-foreground">
                    Max
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-gray-900 tabular-nums dark:text-foreground">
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

      {/* Separate Temperature & Humidity Smooth Area Charts (connectNulls=false, isAnimationActive=false) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.temperature')} (°C)</CardTitle>
            <CardDescription>{t('environment.missingGapNote')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="envTempArea" x1="0" y1="0" x2="0" y2="1">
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
                    dataKey="label"
                    stroke="var(--fg-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--fg-muted)"
                    fontSize={11}
                    unit="°C"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      border: 'none',
                      borderRadius: '12px',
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
                    fill="url(#envTempArea)"
                    activeDot={{ r: 5, fill: '#FFFFFF', stroke: '#1A4D43', strokeWidth: 2.5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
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
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="envHumArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#587A75" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#587A75" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-default)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    stroke="var(--fg-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--fg-muted)"
                    fontSize={11}
                    unit="%"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      border: 'none',
                      borderRadius: '12px',
                      boxShadow: 'var(--shadow-floating)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="humidityPct"
                    name={`${t('dashboard.humidity')} (%)`}
                    stroke="#587A75"
                    strokeWidth={2.5}
                    fill="url(#envHumArea)"
                    activeDot={{ r: 5, fill: '#FFFFFF', stroke: '#587A75', strokeWidth: 2.5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
