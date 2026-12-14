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
  Icon: React.ComponentType<{ className?: string }>;
  spin?: boolean;
}

const STATUS_STYLES: Record<UiStatusBadgeValue, StatusStyle> = {
  ONLINE: { className: 'bg-success-bg text-success', Icon: Wifi },
  OFFLINE: { className: 'bg-neutral-bg text-neutral', Icon: WifiOff },
  ON: { className: 'bg-success-bg text-success', Icon: Power },
  OFF: { className: 'bg-neutral-bg text-neutral', Icon: PowerOff },
  UNKNOWN: { className: 'bg-neutral-bg text-neutral', Icon: HelpCircle },
  PENDING: { className: 'bg-warning-bg text-warning', Icon: Loader2, spin: true },
  SENT: { className: 'bg-info-bg text-info', Icon: Send },
  SUCCESS: { className: 'bg-success-bg text-success', Icon: CheckCircle2 },
  FAILED: { className: 'bg-danger-bg text-danger', Icon: XCircle },
  TIMEOUT: { className: 'bg-danger-bg text-danger', Icon: ClockAlert },
  EXPIRED: { className: 'bg-neutral-bg text-neutral', Icon: Clock },
  STALE: { className: 'bg-warning-bg text-warning', Icon: Clock },
  WARNING: { className: 'bg-warning-bg text-warning', Icon: AlertTriangle },
  SYNCED: { className: 'bg-success-bg text-success', Icon: CheckCircle2 },
  RUNNING: { className: 'bg-success-bg text-success', Icon: CheckCircle2 },
  STOPPED: { className: 'bg-neutral-bg text-neutral', Icon: PowerOff },
  ERROR: { className: 'bg-danger-bg text-danger', Icon: XCircle },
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
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        toneClass,
        className
      )}
    >
      <Icon className={cn('h-3.5 w-3.5 shrink-0', spin && 'animate-spin')} aria-hidden="true" />
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
