import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import viCommon from '@/i18n/locales/vi/common.json';
import enCommon from '@/i18n/locales/en/common.json';
import type { Locale } from '@/domain/entities';

export const LOCALE_STORAGE_KEY = 'smarthome.locale';

export function getInitialLocale(): Locale {
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === 'vi' || stored === 'en') {
      return stored;
    }
  }
  return 'vi';
}

export function persistLocale(locale: Locale): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: viCommon },
    en: { translation: enCommon },
  },
  lng: getInitialLocale(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

export default i18n;
