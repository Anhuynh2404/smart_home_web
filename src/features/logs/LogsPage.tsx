import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, ShieldAlert } from 'lucide-react';
import { hasCapability } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { formatDateTime } from '@/shared/utilities/format';
import { buildSafeCsv, downloadCsvFile } from '@/shared/utilities/csv';

type LogTab = 'events' | 'commands' | 'audit';

export function LogsPage() {
  const { t } = useTranslation();
  const { mockRole, locale, appData } = useAppContext();
  const [tab, setTab] = React.useState<LogTab>('events');
  const [search, setSearch] = React.useState('');

  if (!hasCapability(mockRole, 'VIEW_SYSTEM_LOGS')) {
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

  const q = search.trim().toLowerCase();
  const events = (appData?.systemEvents ?? []).filter(
    (e) =>
      !q ||
      e.code.toLowerCase().includes(q) ||
      e.source.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q)
  );
  const commands = (appData?.commands ?? []).filter(
    (c) =>
      !q ||
      c.commandId.toLowerCase().includes(q) ||
      c.deviceId.toLowerCase().includes(q) ||
      c.status.toLowerCase().includes(q)
  );
  const audits = (appData?.auditLogs ?? []).filter(
    (a) =>
      !q ||
      a.action.toLowerCase().includes(q) ||
      a.targetId.toLowerCase().includes(q) ||
      a.actorRole.toLowerCase().includes(q)
  );

  const handleExport = () => {
    if (tab === 'events') {
      downloadCsvFile(
        'system-events-simulated.csv',
        buildSafeCsv(
          ['eventId', 'timestampUtc', 'level', 'source', 'category', 'code'],
          events.map((e) => [
            e.eventId,
            new Date(e.ts).toISOString(),
            e.level,
            e.source,
            e.category,
            e.code,
          ])
        )
      );
    } else if (tab === 'commands') {
      downloadCsvFile(
        'command-history-simulated.csv',
        buildSafeCsv(
          ['commandId', 'deviceId', 'action', 'power', 'status', 'errorCode', 'issuedAtUtc'],
          commands.map((c) => [
            c.commandId,
            c.deviceId,
            c.action,
            c.params.power,
            c.status,
            c.errorCode ?? '',
            new Date(c.issuedAt).toISOString(),
          ])
        )
      );
    } else {
      downloadCsvFile(
        'audit-logs-simulated.csv',
        buildSafeCsv(
          [
            'auditId',
            'timestampUtc',
            'actorUid',
            'actorRole',
            'action',
            'targetType',
            'targetId',
            'outcome',
          ],
          audits.map((a) => [
            a.auditId,
            new Date(a.ts).toISOString(),
            a.actorUid,
            a.actorRole,
            a.action,
            a.targetType,
            a.targetId,
            a.outcome,
          ])
        )
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.logs')}
        description={t('logs.pageDescription')}
        actions={
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t('common.exportCsv')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['events', 'System Events'],
            ['commands', 'Command History'],
            ['audit', 'Audit Logs'],
          ] as [LogTab, string][]
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tab === id ? 'primary' : 'outline'}
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
        <input
          type="search"
          aria-label={t('common.search')}
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ml-auto h-10 w-full max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface"
        />
      </div>

      <Card>
        <CardContent className="pt-5">
          {tab === 'events' &&
            (events.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Level</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-border">
                    {events.map((e) => (
                      <tr
                        key={e.eventId}
                        className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                          {formatDateTime(e.ts, locale)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            status={
                              e.level === 'ERROR' || e.level === 'SECURITY'
                                ? 'FAILED'
                                : e.level === 'WARNING'
                                  ? 'WARNING'
                                  : 'ONLINE'
                            }
                          />
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs">{e.source}</td>
                        <td className="px-4 py-3.5 font-mono text-xs">{e.category}</td>
                        <td className="px-4 py-3.5 font-mono text-xs">{e.code}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === 'commands' &&
            (commands.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Command ID</th>
                      <th className="px-4 py-3">Device</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Issued At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-border">
                    {commands.map((c) => (
                      <tr
                        key={c.commandId}
                        className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                          {c.commandId.slice(0, 12)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs">{c.deviceId}</td>
                        <td className="px-4 py-3.5 font-mono text-xs">
                          {c.action}({c.params.power})
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                          {formatDateTime(c.issuedAt, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === 'audit' &&
            (audits.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Actor Role</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-border">
                    {audits.map((a) => (
                      <tr
                        key={a.auditId}
                        className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                          {formatDateTime(a.ts, locale)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs">{a.actorRole}</td>
                        <td className="px-4 py-3.5 font-mono text-xs">{a.action}</td>
                        <td className="px-4 py-3.5 font-mono text-xs">
                          {a.targetType}:{a.targetId}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={a.outcome === 'SUCCESS' ? 'SUCCESS' : 'FAILED'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
