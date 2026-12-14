import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import type { Locale, ThemePreference } from '@/domain/entities';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { Button } from '@/shared/components/Button';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';

export function SettingsPage() {
  const { t } = useTranslation();
  const { theme, setTheme, locale, setLocale, providers, dataProvider, demoController, appData } =
    useAppContext();
  const [displayName, setDisplayName] = React.useState(appData?.user.displayName ?? '');
  const [savedNotice, setSavedNotice] = React.useState(false);
  const [confirmReset, setConfirmReset] = React.useState(false);

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.settings')} description={t('settings.pageDescription')} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('settings.appearance')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-theme"
                className="block text-[13.5px] font-medium text-gray-700 dark:text-foreground"
              >
                {t('theme.label')}
              </label>
              <select
                id="settings-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemePreference)}
                className="h-10 w-full rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              >
                <option value="light">{t('theme.light')}</option>
                <option value="dark">{t('theme.dark')}</option>
                <option value="system">{t('theme.system')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="settings-locale"
                className="block text-[13.5px] font-medium text-gray-700 dark:text-foreground"
              >
                {t('language.label')}
              </label>
              <select
                id="settings-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="h-10 w-full rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              >
                <option value="vi">{t('language.vi')}</option>
                <option value="en">{t('language.en')}</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.profile')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-name"
                className="block text-[13.5px] font-medium text-gray-700 dark:text-foreground"
              >
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setSavedNotice(false);
                }}
                className="h-10 w-full rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                onClick={() => {
                  void dataProvider?.updateUserProfile(displayName);
                  setSavedNotice(true);
                }}
              >
                {t('dialog.confirm')}
              </Button>
              {savedNotice && (
                <p className="text-[13.5px] font-medium text-emerald-700 dark:text-emerald-400">
                  Saved (simulated session).
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {demoController && (
          <Card>
            <CardHeader>
              <CardTitle>{t('settings.simulationControls')}</CardTitle>
              <CardDescription>{t('settings.simulationDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-[13.5px]">
              <div className="space-y-2">
                <label
                  htmlFor="sim-latency"
                  className="block font-medium text-gray-700 tabular-nums dark:text-foreground"
                >
                  Simulated Ack Latency: {demoController.getSimulatedLatencyMs()} ms
                </label>
                <input
                  id="sim-latency"
                  type="range"
                  min={100}
                  max={1500}
                  step={50}
                  value={demoController.getSimulatedLatencyMs()}
                  onChange={(e) => demoController.setSimulatedLatency(Number(e.target.value))}
                  className="w-full accent-[#1A4D43]"
                />
              </div>
              <Button size="sm" variant="destructive" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                {t('demo.reset')}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.about')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-[14px] text-gray-600 dark:text-secondary-foreground">
            <p>
              <strong className="text-gray-900 dark:text-foreground">Project:</strong> Smart Home
              IoT Management Website
            </p>
            <p>
              <strong className="text-gray-900 dark:text-foreground">Version:</strong>{' '}
              <span className="font-mono text-xs tabular-nums">V0.3.2-dev</span> (Phase 2.1 — Final
              Verification)
            </p>
            <p>
              <strong className="text-gray-900 dark:text-foreground">Data Provider:</strong>{' '}
              <span className="font-mono text-xs">{providers.mode}</span>
            </p>
            <p>
              <strong className="text-gray-900 dark:text-foreground">Scope:</strong> Website only
              (Android DEFERRED)
            </p>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t('settings.resetConfirmTitle')}
        description={t('settings.resetConfirmDesc')}
        destructive
        onConfirm={() => demoController?.reset()}
      />
    </div>
  );
}
