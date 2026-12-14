import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, ScanFace, ShieldAlert, Trash2 } from 'lucide-react';
import type { FaceUserEntity } from '@/domain/entities';
import { hasCapability } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/Button';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { formatDateTime } from '@/shared/utilities/format';

export function FacesPage() {
  const { t } = useTranslation();
  const { mockRole, locale, faceServiceProvider, faceData } = useAppContext();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | FaceUserEntity['status']>('ALL');
  const [showEnroll, setShowEnroll] = React.useState(false);
  const [displayName, setDisplayName] = React.useState('');
  const [consent, setConsent] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<FaceUserEntity | null>(null);

  if (!hasCapability(mockRole, 'VIEW_FACES')) {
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

  if (!faceServiceProvider || !faceData) {
    return <ErrorState title={t('states.providerUnavailableTitle')} />;
  }

  const canManage = hasCapability(mockRole, 'MANAGE_FACES');
  const { faceUsers, faceRequests, faceService } = faceData;

  const filtered = faceUsers.filter((u) => {
    const matchesSearch =
      u.displayName.toLowerCase().includes(search.toLowerCase()) ||
      u.faceUserId.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!displayName.trim()) {
      setFormError('Display name is required.');
      return;
    }
    if (!consent) {
      setFormError('Explicit consent confirmation is required (SEC-016).');
      return;
    }
    void faceServiceProvider
      .requestEnrollment({
        displayName: displayName.trim(),
        consentConfirmed: consent,
        actorRole: mockRole,
      })
      .then(() => {
        setDisplayName('');
        setConsent(false);
        setShowEnroll(false);
      })
      .catch((err: unknown) => {
        setFormError(err instanceof Error ? err.message : 'ENROLL_FAILED');
      });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.faces')}
        description={t('faces.pageDescription')}
        actions={
          canManage ? (
            <Button
              size="sm"
              disabled={faceService.state !== 'RUNNING'}
              onClick={() => setShowEnroll((s) => !s)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('faces.requestEnrollment')}
            </Button>
          ) : undefined
        }
      />

      {/* Biometric Privacy & Phase 5 Prerequisite Banner */}
      <div className="flex items-start gap-3.5 rounded-2xl border border-teal-200/70 bg-teal-50/60 p-4 text-sm text-gray-800 dark:border-teal-500/30 dark:bg-teal-950/30 dark:text-foreground">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100/80 text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/60 dark:text-teal-300">
          <ScanFace className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-[15px] font-semibold text-[#1A4D43] dark:text-teal-300">
            {t('placeholder.facePrivacy')}
          </p>
          <p className="text-[14px] leading-relaxed text-gray-600 dark:text-secondary-foreground">
            {t('faces.simulatedReadinessNote')}
          </p>
        </div>
      </div>

      {/* Enrollment Request Form (metadata + consent + local Pi camera instructions ONLY) */}
      {showEnroll && canManage && (
        <Card data-testid="face-enroll-wizard">
          <CardHeader>
            <CardTitle>{t('faces.enrollmentWizardTitle')}</CardTitle>
            <CardDescription>{t('faces.enrollmentWizardDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            {formError && <ErrorState description={formError} className="mb-4" />}
            <form onSubmit={handleEnrollSubmit} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="face-display-name" className="block text-xs font-medium">
                  {t('faces.displayName')}
                </label>
                <input
                  id="face-display-name"
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-10 w-full max-w-md rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                  placeholder="e.g. Pham Dung"
                />
              </div>
              <label className="flex items-start gap-2.5 text-[14px] text-gray-700 dark:text-foreground">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#1A4D43]"
                />
                <span>{t('faces.consentCheckbox')}</span>
              </label>
              <p className="rounded-xl bg-[#F8F9FA] p-3 text-[13.5px] leading-relaxed text-gray-600 dark:bg-[#18272D] dark:text-secondary-foreground">
                {t('faces.noProgressFabricationNote')}
              </p>
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  {t('faces.submitEnroll')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowEnroll(false)}
                >
                  {t('dialog.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={t('common.search')}
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface"
        />
        <select
          aria-label={t('common.filterStatus')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface dark:text-foreground"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="PENDING_ENROLLMENT">PENDING_ENROLLMENT</option>
          <option value="ENROLLMENT_FAILED">ENROLLMENT_FAILED</option>
          <option value="PENDING_DELETION">PENDING_DELETION</option>
        </select>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[13.5px] text-gray-500 tabular-nums dark:text-muted-foreground">
          <span>FaceService:</span>
          <StatusBadge status={faceService.state} />
          <span>· Capacity: {faceUsers.filter((u) => u.status === 'ACTIVE').length}/10</span>
        </div>
      </div>

      {/* Face Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t('faces.registeredUsers')}</CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">{t('faces.displayName')}</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Model Version</th>
                    <th className="px-4 py-3">Enrolled At</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-border">
                  {filtered.map((u) => {
                    const initials = u.displayName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr
                        key={u.faceUserId}
                        className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
                          {u.faceUserId.slice(0, 14)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xs font-semibold text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
                              {initials}
                            </span>
                            <span className="text-[15px] font-semibold text-gray-900 dark:text-foreground">
                              {u.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              status={
                                u.status === 'ACTIVE'
                                  ? 'ONLINE'
                                  : u.status === 'INACTIVE'
                                    ? 'OFF'
                                    : u.status === 'ENROLLMENT_FAILED'
                                      ? 'FAILED'
                                      : 'PENDING'
                              }
                            />
                            <span className="font-mono text-xs text-gray-500 dark:text-muted-foreground">
                              {u.status}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                          {u.modelVersion ?? '—'}
                        </td>
                        <td className="px-4 py-3.5 text-gray-500 tabular-nums dark:text-muted-foreground">
                          {u.enrolledAt ? formatDateTime(u.enrolledAt, locale) : '—'}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {(u.status === 'ACTIVE' || u.status === 'INACTIVE') && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    void faceServiceProvider.requestActivation({
                                      faceUserId: u.faceUserId,
                                      active: u.status !== 'ACTIVE',
                                      actorRole: mockRole,
                                    })
                                  }
                                >
                                  {u.status === 'ACTIVE'
                                    ? t('faces.deactivate')
                                    : t('faces.activate')}
                                </Button>
                              )}
                              <button
                                type="button"
                                aria-label={`${t('faces.delete')} ${u.displayName}`}
                                disabled={u.status === 'PENDING_DELETION'}
                                onClick={() => setDeleteTarget(u)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600 transition-colors hover:bg-red-100 disabled:opacity-40 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/60"
                              >
                                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Face Requests */}
      <Card>
        <CardHeader>
          <CardTitle>{t('faces.requestHistory')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2.5 text-[13.5px]">
            {faceRequests.slice(0, 6).map((r) => (
              <div
                key={r.requestId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F9FA] px-4 py-3 dark:bg-[#18272D]"
              >
                <span className="font-mono text-xs text-gray-700 tabular-nums dark:text-foreground">
                  {r.type} · {r.faceUserId.slice(0, 14)}
                </span>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={
                      r.status === 'COMPLETED'
                        ? 'SUCCESS'
                        : r.status === 'FAILED'
                          ? 'FAILED'
                          : 'PENDING'
                    }
                  />
                  {r.failureReason && (
                    <span className="font-mono text-xs text-red-600 dark:text-red-400">
                      {r.failureReason}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t('faces.deleteConfirmTitle')}
        description={t('faces.deleteConfirmDesc')}
        requiredConfirmText={deleteTarget?.displayName}
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          void faceServiceProvider.requestDeletion({
            faceUserId: deleteTarget.faceUserId,
            confirmName: deleteTarget.displayName,
            actorRole: mockRole,
          });
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
