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

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mockLogin } = useAppContext();

  const [selectedRole, setSelectedRole] = React.useState<UserRole>('ADMIN');
  const [email, setEmail] = React.useState('admin.demo@smarthome.local');
  const [password, setPassword] = React.useState('demo-only-not-real');
  const [error, setError] = React.useState<string | null>(null);

  const handleRolePick = (role: UserRole) => {
    setSelectedRole(role);
    const acc = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (acc) setEmail(acc.email);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@') || password.length < 8) {
      setError('Invalid demo email or password (min 8 chars).');
      return;
    }
    mockLogin(selectedRole);
    navigate('/');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('auth.loginTitle')}</CardTitle>
        <CardDescription>{t('auth.loginSubtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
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
          {error && <p className="text-xs text-danger">{error}</p>}
          <Button type="submit" className="w-full">
            {t('auth.signIn')}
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
