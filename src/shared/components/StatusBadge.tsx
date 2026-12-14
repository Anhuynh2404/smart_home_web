import * as React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ClockAlert,
  HelpCircle,
  Loader2,
  Power,
  PowerOff,
  Send,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { UiStatusBadgeValue } from '@/domain/entities';
import { cn } from '@/shared/utilities/format';

interface StatusStyle {
  className: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: string | number }>;
  spin?: boolean;
}

const TONE_ACTIVE =
  'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-400/20';
const TONE_NEUTRAL = 'bg-gray-100 text-gray-600 dark:bg-[#1D2E35] dark:text-gray-300';
const TONE_WARNING =
  'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-400/20';
const TONE_DANGER =
  'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-400/20';
const TONE_INFO =
  'bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20';

const STATUS_STYLES: Record<UiStatusBadgeValue, StatusStyle> = {
  ONLINE: { className: TONE_ACTIVE, Icon: Wifi },
  OFFLINE: { className: TONE_NEUTRAL, Icon: WifiOff },
  ON: { className: TONE_ACTIVE, Icon: Power },
  OFF: { className: TONE_NEUTRAL, Icon: PowerOff },
  UNKNOWN: { className: TONE_NEUTRAL, Icon: HelpCircle },
  PENDING: { className: TONE_WARNING, Icon: Loader2, spin: true },
  SENT: { className: TONE_INFO, Icon: Send },
  SUCCESS: { className: TONE_ACTIVE, Icon: CheckCircle2 },
  FAILED: { className: TONE_DANGER, Icon: XCircle },
  TIMEOUT: { className: TONE_DANGER, Icon: ClockAlert },
  EXPIRED: { className: TONE_NEUTRAL, Icon: Clock },
  STALE: { className: TONE_WARNING, Icon: Clock },
  WARNING: { className: TONE_WARNING, Icon: AlertTriangle },
  SYNCED: { className: TONE_ACTIVE, Icon: CheckCircle2 },
  RUNNING: { className: TONE_ACTIVE, Icon: CheckCircle2 },
  STOPPED: { className: TONE_NEUTRAL, Icon: PowerOff },
  ERROR: { className: TONE_DANGER, Icon: XCircle },
};

export interface StatusBadgeProps {
  status: UiStatusBadgeValue;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { t } = useTranslation();
  const { className: toneClass, Icon, spin } = STATUS_STYLES[status];

  return (
    <span
      data-status={status}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium',
        toneClass,
        className
      )}
    >
      <Icon
        className={cn('h-3.5 w-3.5 shrink-0', spin && 'animate-spin')}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
