import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppContext } from '@/app/providers/AppContext';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/Card';
import { Button } from '@/shared/components/Button';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { providers, sendPasswordReset } = useAppContext();
  const [email, setEmail] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (providers.mode === 'firebase') {
        await sendPasswordReset(email);
      }
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('auth.forgotTitle')}</CardTitle>
        <CardDescription>{t('auth.forgotSubtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="reset-email" className="block text-xs font-medium text-foreground">
              {t('auth.email')}
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-danger-bg p-2.5 text-xs text-danger">
              {error}
            </p>
          )}
          {submitted && (
            <p className="rounded-md bg-info-bg p-2.5 text-xs text-info">
              {providers.mode === 'firebase'
                ? 'Password reset request dispatched to Firebase Auth Emulator (check emulator logs).'
                : t('placeholder.phase1Notice')}
            </p>
          )}
          <Button type="submit" className="w-full">
            {t('auth.sendReset')}
          </Button>
          <div className="text-center">
            <Link to="/login" className="text-xs text-primary hover:underline">
              {t('auth.backToLogin')}
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
