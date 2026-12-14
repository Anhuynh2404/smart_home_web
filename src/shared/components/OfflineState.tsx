import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import { cn } from '@/shared/utilities/format';

export interface OfflineStateProps {
  title?: string;
  description?: string;
  className?: string;
}

export function OfflineState({ title, description, className }: OfflineStateProps) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-bg p-4 text-left',
        className
      )}
    >
      <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold text-warning">{title ?? t('states.offlineTitle')}</h3>
        <p className="text-xs text-foreground">{description ?? t('states.offlineDescription')}</p>
      </div>
    </div>
  );
}
