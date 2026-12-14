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
      <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-bg p-3.5 text-xs text-foreground">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <p>{t('diagnostics.piPowerWarning')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* ESP32-C3 */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-sm">XIAO ESP32-C3 [SIMULATED]</CardTitle>
              <CardDescription className="font-mono text-xs">{esp?.nodeId}</CardDescription>
            </div>
            <Cpu className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Connection</span>
              <StatusBadge status={esp?.status ?? 'UNKNOWN'} />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Firmware</span>
              <span className="font-mono">{esp?.fwVersion ?? 'NOT AVAILABLE'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">RSSI (Simulated)</span>
              <span className="font-mono">
                {esp?.rssiDbm !== undefined ? `${esp.rssiDbm} dBm` : 'UNKNOWN'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Last Heartbeat</span>
              <span className="tabular-nums">
                {esp?.lastSeen ? formatDateTime(esp.lastSeen, locale) : 'UNKNOWN'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Raspberry Pi 3B */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-sm">Raspberry Pi 3B [SIMULATED]</CardTitle>
              <CardDescription className="font-mono text-xs">
                {diagnostics.gateway.gatewayId}
              </CardDescription>
            </div>
            <Server className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Gateway Status</span>
              <StatusBadge status={diagnostics.gateway.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">CPU Temp (Simulated)</span>
              <span className="font-mono">
                {diagnostics.gateway.cpuTempC !== undefined
                  ? `${diagnostics.gateway.cpuTempC} °C`
                  : 'NOT AVAILABLE'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">RAM (Simulated)</span>
              <span className="font-mono">
                {diagnostics.gateway.memUsedMb !== undefined
                  ? `${diagnostics.gateway.memUsedMb}/${diagnostics.gateway.memTotalMb} MB`
                  : 'NOT AVAILABLE'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Queue Depth</span>
              <span className="font-mono">{diagnostics.gateway.eventQueueDepth ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        {/* MQTT */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-sm">Mosquitto MQTT [SIMULATED]</CardTitle>
              <CardDescription className="text-xs">LAN-only (Phase 4)</CardDescription>
            </div>
            <Radio className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Broker</span>
              <StatusBadge status={diagnostics.gateway.mqttBrokerUp ? 'ONLINE' : 'OFFLINE'} />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Public Exposure</span>
              <span className="font-mono">FORBIDDEN (LAN ONLY)</span>
            </div>
          </CardContent>
        </Card>

        {/* FaceService */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-sm">FaceService [SIMULATED]</CardTitle>
              <CardDescription className="text-xs">Local Pi CNN (Phase 5)</CardDescription>
            </div>
            <ScanFace className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">State</span>
              <StatusBadge status={diagnostics.faceService.state} />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Model Version</span>
              <span className="font-mono">{diagnostics.faceService.modelVersion ?? 'UNKNOWN'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Real Integration</span>
              <span className="font-mono text-warning">BLOCKED (DEP-01 / Phase 5)</span>
            </div>
          </CardContent>
        </Card>

        {/* Firebase — MUST NEVER display connected in Phase 2 */}
        <Card data-testid="firebase-diagnostics-card">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-sm">Firebase Backend</CardTitle>
              <CardDescription className="text-xs">Auth / RTDB / Functions</CardDescription>
            </div>
            <Database className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Connection</span>
              <StatusBadge status="OFFLINE" />
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-foreground">Integration Status</span>
              <span className="font-mono font-semibold text-warning">NOT CONNECTED / DEFERRED</span>
            </div>
            <p className="text-muted-foreground">
              Scheduled for Phase 3 (Firebase Backend Integration).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
