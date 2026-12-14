import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import type { Locale, ThemePreference } from '@/domain/entities';

export function AuthLayout() {
  const { t } = useTranslation();
  const { locale, setLocale, theme, setTheme, providers } = useAppContext();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-foreground">
      {providers.mode === 'mock' && (
        <div
          data-testid="demo-mode-banner"
          className="border-b border-warning/30 bg-warning-bg px-3 py-1.5 text-center text-xs font-semibold text-warning"
        >
          {t('app.demoBanner')}
        </div>
      )}
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Home className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold">{t('app.brand')}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label={t('language.label')}
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            className="h-9 rounded-md border border-border-strong bg-surface px-2 text-xs font-medium"
          >
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
          <select
            aria-label={t('theme.label')}
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemePreference)}
            className="h-9 rounded-md border border-border-strong bg-surface px-2 text-xs font-medium"
          >
            <option value="light">{t('theme.light')}</option>
            <option value="dark">{t('theme.dark')}</option>
            <option value="system">{t('theme.system')}</option>
          </select>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
