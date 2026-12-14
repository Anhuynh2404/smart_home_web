import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Inbox } from 'lucide-react';
import { cn } from '@/shared/utilities/format';

export interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center',
        className
      )}
    >
      <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-foreground">{title ?? t('states.emptyTitle')}</h3>
      <p className="max-w-md text-xs text-secondary-foreground">
        {description ?? t('states.emptyDescription')}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
