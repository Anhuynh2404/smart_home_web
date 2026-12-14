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

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t('settings.appearance')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1">
              <label htmlFor="settings-theme" className="block text-xs font-medium">
                {t('theme.label')}
              </label>
              <select
                id="settings-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemePreference)}
                className="h-9 w-full rounded-md border border-border-strong bg-canvas px-3 text-sm"
              >
                <option value="light">{t('theme.light')}</option>
                <option value="dark">{t('theme.dark')}</option>
                <option value="system">{t('theme.system')}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="settings-locale" className="block text-xs font-medium">
                {t('language.label')}
              </label>
              <select
                id="settings-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="h-9 w-full rounded-md border border-border-strong bg-canvas px-3 text-sm"
              >
                <option value="vi">{t('language.vi')}</option>
                <option value="en">{t('language.en')}</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t('settings.profile')}</CardTitle>
            <CardDescription>{t('dashboard.simulatedNotice')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="space-y-1">
              <label htmlFor="settings-name" className="block text-xs font-medium">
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
                className="h-9 w-full rounded-md border border-border-strong bg-canvas px-3 text-sm"
              />
            </div>
            <Button
              size="sm"
              onClick={() => {
                void dataProvider?.updateUserProfile(displayName);
                setSavedNotice(true);
              }}
            >
              {t('dialog.confirm')}
            </Button>
            {savedNotice && <p className="text-xs text-success">Saved (simulated session).</p>}
          </CardContent>
        </Card>

        {demoController && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{t('settings.simulationControls')}</CardTitle>
              <CardDescription>{t('settings.simulationDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-1">
                <label htmlFor="sim-latency" className="block font-medium">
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
                  className="w-full"
                />
              </div>
              <Button size="sm" variant="destructive" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('demo.reset')}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t('settings.about')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs text-secondary-foreground">
            <p>
              <strong>Project:</strong> Smart Home IoT Management Website
            </p>
            <p>
              <strong>Version:</strong> <span className="font-mono">V0.3.1-dev</span> (Phase 2.1 —
              Final Verification)
            </p>
            <p>
              <strong>Data Provider:</strong> <span className="font-mono">{providers.mode}</span>
            </p>
            <p>
              <strong>Scope:</strong> Website only (Android DEFERRED)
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
