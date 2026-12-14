import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Cpu, Database, Radio, ScanFace, Server, ShieldAlert } from 'lucide-react';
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

export function DiagnosticsPage() {
  const { t } = useTranslation();
  const { mockRole, locale, appData } = useAppContext();

  if (!hasCapability(mockRole, 'VIEW_DIAGNOSTICS')) {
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

  if (!appData) return null;
  const { diagnostics } = appData;
  const esp = diagnostics.nodes['node-esp32c3-01'];

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.diagnostics')} description={t('diagnostics.pageDescription')} />

      {/* Explicit Pi Power Risk & Integration Readiness Notice */}
      <div className="flex items-start gap-3.5 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-4 text-sm text-gray-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-foreground">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 text-amber-700 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/60 dark:text-amber-400">
          <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="pt-1 text-[14px] leading-relaxed text-amber-900/90 dark:text-secondary-foreground">
          {t('diagnostics.piPowerWarning')}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* ESP32-C3 */}
        <Card className="flex h-full flex-col justify-between">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-[15px] font-semibold">XIAO ESP32-C3 [SIMULATED]</CardTitle>
              <CardDescription className="font-mono text-xs tabular-nums">
                {esp?.nodeId}
              </CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <Cpu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Connection</span>
              <StatusBadge status={esp?.status ?? 'UNKNOWN'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Firmware</span>
              <span className="font-mono text-xs tabular-nums">
                {esp?.fwVersion ?? 'NOT AVAILABLE'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">RSSI (Simulated)</span>
              <span className="font-mono text-xs tabular-nums">
                {esp?.rssiDbm !== undefined ? `${esp.rssiDbm} dBm` : 'UNKNOWN'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Last Heartbeat</span>
              <span className="text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
                {esp?.lastSeen ? formatDateTime(esp.lastSeen, locale) : 'UNKNOWN'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Raspberry Pi 3B */}
        <Card className="flex h-full flex-col justify-between">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-[15px] font-semibold">
                Raspberry Pi 3B [SIMULATED]
              </CardTitle>
              <CardDescription className="font-mono text-xs tabular-nums">
                {diagnostics.gateway.gatewayId}
              </CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <Server className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Gateway Status</span>
              <StatusBadge status={diagnostics.gateway.status} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">
                CPU Temp (Simulated)
              </span>
              <span className="font-mono text-xs tabular-nums">
                {diagnostics.gateway.cpuTempC !== undefined
                  ? `${diagnostics.gateway.cpuTempC} °C`
                  : 'NOT AVAILABLE'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">RAM (Simulated)</span>
              <span className="font-mono text-xs tabular-nums">
                {diagnostics.gateway.memUsedMb !== undefined
                  ? `${diagnostics.gateway.memUsedMb}/${diagnostics.gateway.memTotalMb} MB`
                  : 'NOT AVAILABLE'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Queue Depth</span>
              <span className="font-mono text-xs tabular-nums">
                {diagnostics.gateway.eventQueueDepth ?? 0}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* MQTT */}
        <Card className="flex h-full flex-col justify-between">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-[15px] font-semibold">
                Mosquitto MQTT [SIMULATED]
              </CardTitle>
              <CardDescription className="text-xs">LAN-only (Phase 4)</CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <Radio className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Broker</span>
              <StatusBadge status={diagnostics.gateway.mqttBrokerUp ? 'ONLINE' : 'OFFLINE'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Public Exposure</span>
              <span className="font-mono text-xs">FORBIDDEN (LAN ONLY)</span>
            </div>
          </CardContent>
        </Card>

        {/* FaceService */}
        <Card className="flex h-full flex-col justify-between">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-[15px] font-semibold">FaceService [SIMULATED]</CardTitle>
              <CardDescription className="text-xs">Local Pi CNN (Phase 5)</CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
              <ScanFace className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">State</span>
              <StatusBadge status={diagnostics.faceService.state} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Model Version</span>
              <span className="font-mono text-xs tabular-nums">
                {diagnostics.faceService.modelVersion ?? 'UNKNOWN'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Real Integration</span>
              <span className="font-mono text-xs font-medium text-amber-600 dark:text-amber-400">
                BLOCKED (DEP-01 / Phase 5)
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Firebase — MUST NEVER display connected in Phase 2 */}
        <Card
          data-testid="firebase-diagnostics-card"
          className="flex h-full flex-col justify-between"
        >
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-[15px] font-semibold">Firebase Backend</CardTitle>
              <CardDescription className="text-xs">Auth / RTDB / Functions</CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-[#1D2E35] dark:text-muted-foreground">
              <Database className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">Connection</span>
              <StatusBadge status="OFFLINE" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-secondary-foreground">
                Integration Status
              </span>
              <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                NOT CONNECTED / DEFERRED
              </span>
            </div>
            <p className="rounded-xl bg-[#F8F9FA] p-2.5 text-xs text-gray-500 dark:bg-[#18272D] dark:text-muted-foreground">
              Scheduled for Phase 3 (Firebase Backend Integration).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
