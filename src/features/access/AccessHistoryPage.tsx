import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, ShieldAlert } from 'lucide-react';
import type { AccessEventEntity } from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import { formatDateTime } from '@/shared/utilities/format';
import { buildSafeCsv, downloadCsvFile } from '@/shared/utilities/csv';

const PAGE_SIZE = 10;

export function AccessHistoryPage() {
  const { t } = useTranslation();
  const { mockRole, locale, faceData } = useAppContext();
  const [search, setSearch] = React.useState('');
  const [resultFilter, setResultFilter] = React.useState<'ALL' | 'ACCEPTED' | 'REJECTED'>('ALL');
  const [sortAsc, setSortAsc] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<AccessEventEntity | null>(null);

  if (!hasCapability(mockRole, 'VIEW_ACCESS_HISTORY')) {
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

  const canExport = hasCapability(mockRole, 'EXPORT_ACCESS_HISTORY');
  const canSeeScores = hasCapability(mockRole, 'VIEW_ACCESS_SCORES');

  const filtered = (faceData?.accessEvents ?? [])
    .filter((ev) => {
      if (resultFilter !== 'ALL' && ev.recognition.result !== resultFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        ev.eventId.toLowerCase().includes(q) ||
        (ev.faceUserId ?? 'unknown').toLowerCase().includes(q) ||
        ev.recognition.reason.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (sortAsc ? a.ts - b.ts : b.ts - a.ts));

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCsv = () => {
    if (!canExport) return;
    const headers = [
      'eventId',
      'timestampUtc',
      'faceUserId',
      'recognitionResult',
      'recognitionReason',
      'authorizationResult',
      'actuatorResult',
      'doorPosition',
      'doorLock',
    ];
    const rows = filtered.map((ev) => [
      ev.eventId,
      new Date(ev.ts).toISOString(),
      ev.faceUserId ?? 'UNRECOGNIZED',
      ev.recognition.result,
      ev.recognition.reason,
      ev.authorization.result,
      ev.actuator.result,
      ev.doorState.position,
      ev.doorState.lock,
    ]);
    downloadCsvFile('access-history-simulated.csv', buildSafeCsv(headers, rows));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.access')}
        description={t('access.pageDescription')}
        actions={
          canExport ? (
            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('common.exportCsv')}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={t('common.search')}
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface"
        />
        <select
          aria-label={t('common.filterStatus')}
          value={resultFilter}
          onChange={(e) => {
            setResultFilter(e.target.value as typeof resultFilter);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface dark:text-foreground"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="ACCEPTED">ACCEPTED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
        <Button size="sm" variant="outline" onClick={() => setSortAsc((s) => !s)}>
          {sortAsc ? '↑ Oldest' : '↓ Newest'}
        </Button>
      </div>

      <Card>
        <CardContent className="pt-5">
          {pageItems.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Event ID</th>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">User ID</th>
                    <th className="px-4 py-3">Recognition</th>
                    <th className="px-4 py-3">Authorization</th>
                    <th className="px-4 py-3">Actuator</th>
                    <th className="px-4 py-3">Door Position</th>
                    <th className="px-4 py-3">Lock State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-border">
                  {pageItems.map((ev) => (
                    <tr
                      key={ev.eventId}
                      onClick={() => setSelected(ev)}
                      className="cursor-pointer transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                        {ev.eventId.slice(0, 8)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                        {formatDateTime(ev.ts, locale)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">
                        {ev.faceUserId ? ev.faceUserId.slice(0, 14) : t('access.unrecognized')}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <StatusBadge
                            status={ev.recognition.result === 'ACCEPTED' ? 'SUCCESS' : 'FAILED'}
                          />
                          <span className="font-mono text-xs text-gray-500 dark:text-muted-foreground">
                            ({ev.recognition.reason})
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">{ev.authorization.result}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{ev.actuator.result}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{ev.doorState.position}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{ev.doorState.lock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-[13.5px] text-gray-500 tabular-nums dark:text-secondary-foreground">
            <span>
              Page {safePage} / {totalPages} ({filtered.length} records)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selected && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-mono">Event Detail: {selected.eventId}</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <p>
              <strong>Recognition:</strong> {selected.recognition.result} (
              {selected.recognition.reason})
              {canSeeScores && selected.recognition.score !== undefined
                ? ` · score=${selected.recognition.score}, margin=${selected.recognition.margin ?? '—'}, latency=${selected.recognition.latencyMs ?? '—'}ms`
                : ''}
            </p>
            <p>
              <strong>Authorization:</strong> {selected.authorization.result} (
              {selected.authorization.reason})
            </p>
            <p>
              <strong>Actuator:</strong> {selected.actuator.result} · <strong>Door:</strong>{' '}
              {selected.doorState.position} / {selected.doorState.lock}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
