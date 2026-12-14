import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, ShieldAlert } from 'lucide-react';
import type { UserRole } from '@/domain/entities';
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
import { ErrorState } from '@/shared/components/ErrorState';
import { formatDateTime } from '@/shared/utilities/format';

export function UsersPage() {
  const { t } = useTranslation();
  const { mockRole, locale, dataProvider, appData } = useAppContext();

  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'ALL' | UserRole>('ALL');
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<UserRole>('MEMBER');
  const [errMsg, setErrMsg] = React.useState<string | null>(null);

  if (!hasCapability(mockRole, 'VIEW_USERS')) {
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

  if (!dataProvider || !appData) {
    return <ErrorState title={t('states.providerUnavailableTitle')} />;
  }

  const filtered = appData.members.filter((m) => {
    if (roleFilter !== 'ALL' && m.member.role !== roleFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return m.displayName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    void dataProvider
      .upsertMember({
        displayName: name,
        email,
        role,
        actorRole: mockRole,
      })
      .then(() => {
        setName('');
        setEmail('');
        setShowCreate(false);
      })
      .catch((err: unknown) => {
        setErrMsg(err instanceof Error ? err.message : 'ERROR');
      });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.users')}
        description={t('users.pageDescription')}
        actions={
          <Button size="sm" onClick={() => setShowCreate((s) => !s)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('users.createUser')}
          </Button>
        }
      />

      {errMsg && <ErrorState description={errMsg} onRetry={() => setErrMsg(null)} />}

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>{t('users.createUser')}</CardTitle>
            <CardDescription>{t('users.simulatedAccountNote')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Display Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              />
              <input
                type="email"
                required
                placeholder="demo@smarthome.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
              />
              <div className="flex gap-2">
                <select
                  aria-label="Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="h-10 flex-1 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-[#18272D] dark:focus:bg-[#131F24]"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="MEMBER">MEMBER</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
                <Button type="submit" size="sm">
                  {t('dialog.confirm')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={t('common.search')}
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-foreground transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface"
        />
        <select
          aria-label="Filter role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
          className="h-10 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors focus:border-[#1A4D43] focus:outline-none focus:ring-2 focus:ring-[#1A4D43]/15 dark:border-border dark:bg-surface dark:text-foreground"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="ADMIN">ADMIN</option>
          <option value="MEMBER">MEMBER</option>
          <option value="VIEWER">VIEWER</option>
        </select>
      </div>

      <Card>
        <CardContent className="pt-5">
          <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-border">
            <table className="w-full text-left text-[13.5px]">
              <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-[#6B7280] dark:bg-[#18272D] dark:text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-border">
                {filtered.map((item) => {
                  const initials = item.displayName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <tr
                      key={item.member.uid}
                      className="transition-colors hover:bg-gray-50/70 dark:hover:bg-[#18272D]/60"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xs font-semibold text-[#1A4D43] ring-1 ring-inset ring-teal-700/15 dark:bg-teal-950/40 dark:text-teal-300">
                            {initials}
                          </span>
                          <span className="text-[15px] font-semibold text-gray-900 dark:text-foreground">
                            {item.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-gray-500 dark:text-muted-foreground">
                        {item.email}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Role for ${item.displayName}`}
                          value={item.member.role}
                          onChange={(e) => {
                            setErrMsg(null);
                            void dataProvider
                              .upsertMember({
                                uid: item.member.uid,
                                displayName: item.displayName,
                                email: item.email,
                                role: e.target.value as UserRole,
                                actorRole: mockRole,
                              })
                              .catch((err: unknown) => {
                                setErrMsg(err instanceof Error ? err.message : 'ERROR');
                              });
                          }}
                          className="h-9 rounded-xl border border-gray-200 bg-[#F8F9FA] px-3 text-xs font-semibold text-foreground transition-colors focus:border-[#1A4D43] focus:bg-white focus:outline-none dark:border-border dark:bg-[#18272D]"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MEMBER">MEMBER</option>
                          <option value="VIEWER">VIEWER</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={item.member.status === 'ACTIVE' ? 'ONLINE' : 'OFFLINE'}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setErrMsg(null);
                            void dataProvider
                              .toggleMemberStatus(item.member.uid, mockRole)
                              .catch((err: unknown) => {
                                setErrMsg(err instanceof Error ? err.message : 'ERROR');
                              });
                          }}
                        >
                          {item.member.status === 'ACTIVE'
                            ? t('faces.deactivate')
                            : t('faces.activate')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('users.recentAudit')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-[13.5px]">
          {appData.auditLogs.slice(0, 5).map((a) => (
            <div
              key={a.auditId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F9FA] px-4 py-3 dark:bg-[#18272D]"
            >
              <span className="font-mono text-xs text-gray-700 dark:text-foreground">
                {a.action} · {a.targetType}:{a.targetId}
              </span>
              <span className="text-xs text-gray-500 tabular-nums dark:text-muted-foreground">
                {a.outcome} · {formatDateTime(a.ts, locale)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
