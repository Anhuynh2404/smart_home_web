import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  const [email, setEmail] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('auth.forgotTitle')}</CardTitle>
        <CardDescription>{t('auth.forgotSubtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
          className="space-y-4"
        >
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
          {submitted && (
            <p className="rounded-md bg-info-bg p-2.5 text-xs text-info">
              {t('placeholder.phase1Notice')}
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
