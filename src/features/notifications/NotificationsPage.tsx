import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCheck, FlaskConical, UserX, WifiOff } from 'lucide-react';
import type { NotificationSeverity, NotificationType } from '@/domain/entities';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { cn, formatDateTime } from '@/shared/utilities/format';

function getNotificationIconMeta(item: { severity: NotificationSeverity; type: NotificationType }) {
  if (
    item.severity === 'CRITICAL' ||
    item.type === 'GATEWAY_OFFLINE' ||
    item.type === 'DEVICE_OFFLINE' ||
    item.type === 'COMMAND_FAILED'
  ) {
    return {
      Icon: WifiOff,
      boxClass:
        'bg-red-50 text-red-600 ring-1 ring-inset ring-red-600/15 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-400/20',
    };
  }
  if (
    item.severity === 'WARNING' ||
    item.type === 'UNKNOWN_PERSON' ||
    item.type === 'SECURITY_ALERT'
  ) {
    return {
      Icon: UserX,
      boxClass:
        'bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-950/40 dark:text-amber-400 dark:ring-amber-400/20',
    };
  }
  return {
    Icon: FlaskConical,
    boxClass:
      'bg-teal-50 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-400/20',
  };
}

export function NotificationsPage() {
  const { t } = useTranslation();
  const { locale, dataProvider, appData } = useAppContext();
  const [severityFilter, setSeverityFilter] = React.useState<'ALL' | NotificationSeverity>('ALL');
  const [typeFilter, setTypeFilter] = React.useState<'ALL' | NotificationType>('ALL');

  const notifications = appData?.notifications ?? [];
  const filtered = notifications.filter((n) => {
    if (severityFilter !== 'ALL' && n.severity !== severityFilter) return false;
    if (typeFilter !== 'ALL' && n.type !== typeFilter) return false;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.notifications')}
        description={`${unreadCount} unread (synchronized with Topbar)`}
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled={unreadCount === 0}
            onClick={() => void dataProvider?.markAllNotificationsRead()}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            {t('notifications.markAllRead')}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as typeof severityFilter)}
          className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 dark:border-border dark:bg-surface dark:text-foreground"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="INFO">INFO</option>
          <option value="WARNING">WARNING</option>
          <option value="CRITICAL">CRITICAL</option>
        </select>
        <select
          aria-label="Filter type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 dark:border-border dark:bg-surface dark:text-foreground"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="UNKNOWN_PERSON">UNKNOWN_PERSON</option>
          <option value="DEVICE_OFFLINE">DEVICE_OFFLINE</option>
          <option value="GATEWAY_OFFLINE">GATEWAY_OFFLINE</option>
          <option value="COMMAND_FAILED">COMMAND_FAILED</option>
          <option value="FACE_REQUEST_RESULT">FACE_REQUEST_RESULT</option>
          <option value="SECURITY_ALERT">SECURITY_ALERT</option>
          <option value="SYSTEM_WARNING">SYSTEM_WARNING</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const targetLink =
              n.refType === 'device'
                ? `/devices/${n.refId}`
                : n.refType === 'accessEvent'
                  ? '/access'
                  : n.refType === 'faceUser'
                    ? '/faces'
                    : n.refType === 'automation'
                      ? '/automation'
                      : '/diagnostics';
            const { Icon, boxClass } = getNotificationIconMeta(n);

            return (
              <div
                key={n.notificationId}
                className={cn(
                  'rounded-2xl border border-gray-100 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-colors hover:bg-gray-50/70 dark:border-border/80 dark:bg-surface dark:hover:bg-[#18272D]',
                  n.read && 'opacity-75'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        boxClass
                      )}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-semibold text-gray-900 dark:text-foreground">
                          {t(n.titleKey)}
                        </span>
                        {!n.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#1A4D43] dark:bg-[#2D8A78]" />
                        )}
                      </div>
                      <p className="text-[14.5px] leading-relaxed text-gray-600 dark:text-secondary-foreground">
                        {t(n.bodyKey)}
                      </p>
                      <p className="text-[13px] font-medium text-gray-400 tabular-nums dark:text-muted-foreground">
                        {n.type} · {formatDateTime(n.createdAt, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 self-center">
                    <Link
                      to={targetLink}
                      className="rounded-lg bg-[#1A4D43] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#143D35] dark:bg-[#2D8A78] dark:hover:bg-[#247364]"
                    >
                      {t('device.viewDetails')}
                    </Link>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void dataProvider?.markNotificationRead(n.notificationId)}
                        className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-border dark:bg-[#131F24] dark:text-gray-200 dark:hover:bg-muted"
                      >
                        {t('notifications.markRead')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
