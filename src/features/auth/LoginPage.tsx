import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { Button } from '@/shared/components/Button';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState('admin.demo@smarthome.local');
  const [password, setPassword] = React.useState('••••••••');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
