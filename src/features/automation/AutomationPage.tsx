import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Play, Plus, ShieldAlert, Trash2, Workflow } from 'lucide-react';
import type { PowerState } from '@/domain/entities';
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

export function AutomationPage() {
  const { t } = useTranslation();
  const { mockRole, locale, dataProvider, demoController, appData } = useAppContext();

  const [showForm, setShowForm] = React.useState(false);
  const [name, setName] = React.useState('');
  const [triggerType, setTriggerType] = React.useState<
    'TEMPERATURE_ABOVE' | 'MOTION_DETECTED' | 'SCHEDULE'
  >('TEMPERATURE_ABOVE');
  const [threshold, setThreshold] = React.useState(30);
  const [cron, setCron] = React.useState('0 18 * * *');
  const [actionType, setActionType] = React.useState<'DEVICE_COMMAND' | 'NOTIFY'>('DEVICE_COMMAND');
  const [deviceId, setDeviceId] = React.useState<'lamp-01' | 'fan-01'>('fan-01');
  const [power, setPower] = React.useState<PowerState>('ON');
  const [errMsg, setErrMsg] = React.useState<string | null>(null);

  if (!hasCapability(mockRole, 'VIEW_AUTOMATION')) {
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

  if (!dataProvider || !appData) {
    return <ErrorState title={t('states.providerUnavailableTitle')} />;
  }

  const canManage = hasCapability(mockRole, 'MANAGE_AUTOMATION');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    void dataProvider
      .upsertAutomation(
        {
          name: name.trim(),
          enabled: false,
          trigger:
            triggerType === 'TEMPERATURE_ABOVE'
              ? { type: triggerType, sensorId: 'sensor-temp-01', threshold }
              : triggerType === 'MOTION_DETECTED'
                ? { type: triggerType, sensorId: 'sensor-pir-01' }
                : { type: triggerType, cron },
          action:
            actionType === 'DEVICE_COMMAND'
              ? { type: 'DEVICE_COMMAND', deviceId, power }
              : {
                  type: 'NOTIFY',
                  notifyTitleKey: 'notifications.automationTriggered.title',
                  notifySeverity: 'WARNING',
                },
          priority: 50,
          cooldownSeconds: 300,
          manualOverrideSeconds: 600,
          offlinePolicy: 'GATEWAY',
        },
        mockRole
      )
      .then(() => {
        setName('');
        setShowForm(false);
      })
      .catch((err: unknown) => {
        setErrMsg(err instanceof Error ? err.message : 'ERROR');
      });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.automation')}
        description={t('automation.pageDescription')}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setShowForm((s) => !s)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('automation.createRule')}
            </Button>
          ) : undefined
        }
      />

      {errMsg && <ErrorState description={errMsg} onRetry={() => setErrMsg(null)} />}

      {showForm && canManage && (
        <Card>
          <CardHeader>
            <CardTitle>{t('automation.createRule')}</CardTitle>
            <CardDescription>{t('automation.scopeNote')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Rule name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              />
              <select
                aria-label="Trigger type"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as typeof triggerType)}
                className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              >
                <option value="TEMPERATURE_ABOVE">TEMPERATURE_ABOVE (with hysteresis)</option>
                <option value="MOTION_DETECTED">MOTION_DETECTED (PIR)</option>
                <option value="SCHEDULE">SCHEDULE (Cron)</option>
              </select>
              {triggerType === 'TEMPERATURE_ABOVE' && (
                <input
                  type="number"
                  min={-40}
                  max={80}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm tabular-nums text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                />
              )}
              {triggerType === 'SCHEDULE' && (
                <input
                  type="text"
                  value={cron}
                  onChange={(e) => setCron(e.target.value)}
                  className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 font-mono text-xs text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                />
              )}
              <select
                aria-label="Action type"
                value={actionType}
                onChange={(e) => setActionType(e.target.value as typeof actionType)}
                className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              >
                <option value="DEVICE_COMMAND">DEVICE_COMMAND (LAMP/FAN only)</option>
                <option value="NOTIFY">NOTIFY (Security/Alert)</option>
              </select>
              {actionType === 'DEVICE_COMMAND' && (
                <div className="flex gap-2">
                  <select
                    aria-label="Target device"
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value as typeof deviceId)}
                    className="h-10 flex-1 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                  >
                    <option value="lamp-01">lamp-01</option>
                    <option value="fan-01">fan-01</option>
                  </select>
                  <select
                    aria-label="Target power"
                    value={power}
                    onChange={(e) => setPower(e.target.value as PowerState)}
                    className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                  >
                    <option value="ON">ON</option>
                    <option value="OFF">OFF</option>
                  </select>
                </div>
              )}
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  {t('dialog.confirm')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  {t('dialog.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {appData.automations.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {appData.automations.map((rule) => (
            <Card key={rule.ruleId} className="flex h-full flex-col justify-between">
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20">
                        <Workflow className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <CardTitle className="text-[15px] font-semibold">{rule.name}</CardTitle>
                        <CardDescription className="mt-0.5 font-mono text-xs tabular-nums">
                          {rule.trigger.type}
                          {rule.trigger.threshold !== undefined
                            ? ` > ${rule.trigger.threshold}°C`
                            : ''}
                          {rule.trigger.cron ? ` (${rule.trigger.cron})` : ''} →{' '}
                          {rule.action.type === 'DEVICE_COMMAND'
                            ? `${rule.action.deviceId} ${rule.action.power}`
                            : 'NOTIFY'}
                        </CardDescription>
                      </div>
                    </div>
                    <StatusBadge status={rule.enabled ? 'ON' : 'OFF'} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5 pb-4 text-[13.5px]">
                  <p className="rounded-xl bg-[#F8F9FA] px-3.5 py-2.5 text-[13px] text-gray-600 tabular-nums dark:bg-[#18272D] dark:text-secondary-foreground">
                    Priority: {rule.priority} · Cooldown: {rule.cooldownSeconds}s · Override:{' '}
                    {rule.manualOverrideSeconds}s · Policy: {rule.offlinePolicy} (ADR-014 PROPOSED)
                  </p>
                  {rule.lastRunAt && (
                    <p className="text-[13px] text-gray-500 tabular-nums dark:text-muted-foreground">
                      Last run: {formatDateTime(rule.lastRunAt, locale)} ({rule.lastResult})
                    </p>
                  )}
                </CardContent>
              </div>
              {canManage && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-3.5 dark:border-border">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void dataProvider.upsertAutomation(
                          { ...rule, enabled: !rule.enabled },
                          mockRole
                        )
                      }
                    >
                      {rule.enabled ? t('faces.deactivate') : t('faces.activate')}
                    </Button>
                    {demoController && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setErrMsg(null);
                          try {
                            demoController.simulateAutomationRun(rule.ruleId, mockRole);
                          } catch (err) {
                            setErrMsg(err instanceof Error ? err.message : 'ERROR');
                          }
                        }}
                      >
                        <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        {t('automation.simulateRun')}
                      </Button>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${rule.name}`}
                    onClick={() => void dataProvider.deleteAutomation(rule.ruleId, mockRole)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600 transition-colors hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
