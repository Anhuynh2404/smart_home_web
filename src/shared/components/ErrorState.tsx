import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import { cn } from '@/shared/utilities/format';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ title, description, onRetry, className }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger-bg p-6 text-center',
        className
      )}
    >
      <AlertCircle className="h-7 w-7 text-danger" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-danger">{title ?? t('states.errorTitle')}</h3>
      <p className="max-w-md text-xs text-foreground">
        {description ?? t('states.errorDescription')}
      </p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="mt-2">
          {t('states.retry')}
        </Button>
      )}
    </div>
  );
}
