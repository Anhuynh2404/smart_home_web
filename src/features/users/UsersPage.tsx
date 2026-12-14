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
                className="h-9 rounded-md border border-border-strong bg-canvas px-3 text-sm"
              />
              <input
                type="email"
                required
                placeholder="demo@smarthome.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 rounded-md border border-border-strong bg-canvas px-3 text-sm"
              />
              <div className="flex gap-2">
                <select
                  aria-label="Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="h-9 flex-1 rounded-md border border-border-strong bg-canvas px-2 text-xs"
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
          className="h-9 w-full max-w-xs rounded-md border border-border-strong bg-surface px-3 text-sm"
        />
        <select
          aria-label="Filter role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
          className="h-9 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium"
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="ADMIN">ADMIN</option>
          <option value="MEMBER">MEMBER</option>
          <option value="VIEWER">VIEWER</option>
        </select>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-secondary-foreground">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={item.member.uid}>
                    <td className="py-2.5 pr-3 font-medium">{item.displayName}</td>
                    <td className="py-2.5 pr-3 font-mono">{item.email}</td>
                    <td className="py-2.5 pr-3">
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
                        className="h-8 rounded border border-border-strong bg-canvas px-2 text-xs"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MEMBER">MEMBER</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        status={item.member.status === 'ACTIVE' ? 'ONLINE' : 'OFFLINE'}
                      />
                    </td>
                    <td className="py-2.5 text-right">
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
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t('users.recentAudit')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {appData.auditLogs.slice(0, 5).map((a) => (
            <div
              key={a.auditId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2"
            >
              <span className="font-mono">
                {a.action} · {a.targetType}:{a.targetId}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {a.outcome} · {formatDateTime(a.ts, locale)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
