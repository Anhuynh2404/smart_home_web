import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale } from '@/domain/entities';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  const tag = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(tag, options).format(value);
}

export function formatDateTime(
  ts: number,
  locale: Locale,
  timeZone = 'Asia/Ho_Chi_Minh'
): string {
  const tag = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(tag, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ts));
}
