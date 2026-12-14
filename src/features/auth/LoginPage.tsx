import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { UserRole } from '@/domain/entities';
import { useAppContext } from '@/app/providers/AppContext';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { Button } from '@/shared/components/Button';

const DEMO_ACCOUNTS: { role: UserRole; email: string; label: string }[] = [
  { role: 'ADMIN', email: 'admin.demo@smarthome.local', label: 'ADMIN — Nguyen An (Demo)' },
  { role: 'MEMBER', email: 'member.demo@smarthome.local', label: 'MEMBER — Tran Binh (Demo)' },
  { role: 'VIEWER', email: 'viewer.demo@smarthome.local', label: 'VIEWER — Le Chi (Demo)' },
];

const EMULATOR_QUICK_ACCOUNTS: { label: string; email: string; password: string }[] = [
  { label: 'ADMIN', email: 'admin@smarthome.test', password: 'AdminPass123!' },
  { label: 'MEMBER', email: 'member@smarthome.test', password: 'MemberPass123!' },
  { label: 'VIEWER', email: 'viewer@smarthome.test', password: 'ViewerPass123!' },
];

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { providers, mockLogin, signInWithEmail, authState } = useAppContext();

  const isFirebase = providers.mode === 'firebase';
  const [selectedRole, setSelectedRole] = React.useState<UserRole>('ADMIN');
  const [email, setEmail] = React.useState(
    isFirebase ? 'admin@smarthome.test' : 'admin.demo@smarthome.local'
  );
  const [password, setPassword] = React.useState(isFirebase ? '' : 'demo-only-not-real');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isFirebase && authState.status === 'authenticated') {
      navigate('/', { replace: true });
    }
  }, [isFirebase, authState.status, navigate]);

  const handleRolePick = (role: UserRole) => {
    setSelectedRole(role);
    const acc = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (acc) setEmail(acc.email);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isFirebase) {
      if (!email.includes('@') || password.length < 8) {
        setError('Invalid demo email or password (min 8 chars).');
        return;
      }
      mockLogin(selectedRole);
      navigate('/');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{t('auth.loginTitle')}</CardTitle>
          {isFirebase && providers.isEmulatorMode && (
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1A4D43] ring-1 ring-inset ring-teal-700/15">
              LOCAL EMULATOR
            </span>
          )}
        </div>
        <CardDescription>{t('auth.loginSubtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!isFirebase && (
            <div className="space-y-1">
              <label
                htmlFor="demo-account-select"
                className="block text-xs font-medium text-foreground"
              >
                {t('auth.demoAccountSelect')}
              </label>
              <select
                id="demo-account-select"
                value={selectedRole}
                onChange={(e) => handleRolePick(e.target.value as UserRole)}
                className="h-9 w-full rounded-md border border-border-strong bg-canvas px-3 text-xs font-medium text-foreground"
              >
                {DEMO_ACCOUNTS.map((a) => (
                  <option key={a.role} value={a.role}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isFirebase && providers.isEmulatorMode && (
            <div className="rounded-xl bg-canvas p-2.5 text-xs">
              <p className="mb-1.5 font-medium text-muted-foreground">
                Emulator seeded accounts (local only):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EMULATOR_QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                      setError(null);
                    }}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="login-email" className="block text-xs font-medium text-foreground">
              {t('auth.email')}
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="login-password" className="block text-xs font-medium text-foreground">
              {t('auth.password')}
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </div>
          {(error || (isFirebase && authState.status === 'error' && authState.errorMessage)) && (
            <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">
              {error ?? authState.errorMessage}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? t('common.loading') : t('auth.signIn')}
          </Button>
          <div className="text-center">
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              {t('auth.forgotLink')}
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
