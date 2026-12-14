import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCheck } from 'lucide-react';
import type { NotificationSeverity, NotificationType } from '@/domain/entities';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { Card, CardContent } from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { formatDateTime } from '@/shared/utilities/format';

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
          className="h-9 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium"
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
          className="h-9 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium"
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
        <div className="space-y-2.5">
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

            return (
              <Card key={n.notificationId} className={n.read ? 'opacity-75' : 'border-primary/40'}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={
                          n.severity === 'CRITICAL'
                            ? 'FAILED'
                            : n.severity === 'WARNING'
                              ? 'WARNING'
                              : 'ONLINE'
                        }
                      />
                      <span className="text-sm font-semibold">{t(n.titleKey)}</span>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </div>
                    <p className="text-xs text-secondary-foreground">{t(n.bodyKey)}</p>
                    <p className="tabular-nums text-[11px] text-muted-foreground">
                      {n.type} · {formatDateTime(n.createdAt, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button asChild size="sm" variant="ghost">
                      <Link to={targetLink}>{t('device.viewDetails')}</Link>
                    </Button>
                    {!n.read && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void dataProvider?.markNotificationRead(n.notificationId)}
                      >
                        {t('notifications.markRead')}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
