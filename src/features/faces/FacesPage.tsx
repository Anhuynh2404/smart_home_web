import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Info, Plus, ShieldAlert, Trash2 } from 'lucide-react';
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
      <div className="flex items-start gap-2.5 rounded-lg border border-info/30 bg-info-bg p-3.5 text-xs text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-info">{t('placeholder.facePrivacy')}</p>
          <p>{t('faces.simulatedReadinessNote')}</p>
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
                  className="w-full max-w-md rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm"
                  placeholder="e.g. Pham Dung"
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>{t('faces.consentCheckbox')}</span>
              </label>
              <p className="rounded-md bg-muted p-2.5 text-xs text-secondary-foreground">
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
          className="h-9 w-full max-w-xs rounded-md border border-border-strong bg-surface px-3 text-sm"
        />
        <select
          aria-label={t('common.filterStatus')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-9 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="PENDING_ENROLLMENT">PENDING_ENROLLMENT</option>
          <option value="ENROLLMENT_FAILED">ENROLLMENT_FAILED</option>
          <option value="PENDING_DELETION">PENDING_DELETION</option>
        </select>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          FaceService: <StatusBadge status={faceService.state} /> · Capacity:{' '}
          {faceUsers.filter((u) => u.status === 'ACTIVE').length}/10
        </span>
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
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-secondary-foreground">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">{t('faces.displayName')}</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Model Version</th>
                    <th className="py-2 pr-3">Enrolled At</th>
                    {canManage && <th className="py-2 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((u) => (
                    <tr key={u.faceUserId}>
                      <td className="py-2.5 pr-3 font-mono">{u.faceUserId.slice(0, 14)}</td>
                      <td className="py-2.5 pr-3 font-medium">{u.displayName}</td>
                      <td className="py-2.5 pr-3">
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
                        <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                          {u.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{u.modelVersion ?? '—'}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {u.enrolledAt ? formatDateTime(u.enrolledAt, locale) : '—'}
                      </td>
                      {canManage && (
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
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
                            <Button
                              size="sm"
                              variant="destructive"
                              aria-label={`${t('faces.delete')} ${u.displayName}`}
                              disabled={u.status === 'PENDING_DELETION'}
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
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
          <div className="space-y-2 text-xs">
            {faceRequests.slice(0, 6).map((r) => (
              <div
                key={r.requestId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2"
              >
                <span className="font-mono">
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
                    <span className="font-mono text-danger">{r.failureReason}</span>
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
