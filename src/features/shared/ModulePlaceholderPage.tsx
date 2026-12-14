import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { canAccessRoute } from '@/domain/services/permissions';
import { useAppContext } from '@/app/providers/AppContext';
import { PageHeader } from '@/shared/components/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/Card';
import { EmptyState } from '@/shared/components/EmptyState';
import { Button } from '@/shared/components/Button';

export interface ModulePlaceholderPageProps {
  pageId: string;
  titleKey: string;
  showFacePrivacy?: boolean;
}

export function ModulePlaceholderPage({
  pageId,
  titleKey,
  showFacePrivacy = false,
}: ModulePlaceholderPageProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const params = useParams();
  const { mockRole } = useAppContext();

  if (!canAccessRoute(mockRole, location.pathname)) {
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

  return (
    <div className="space-y-4" data-testid={`page-shell-${pageId}`}>
      <PageHeader
        title={t(titleKey)}
        description={
          params.deviceId
            ? `${pageId} · ${params.deviceId} — ${t('placeholder.phase1Notice')}`
            : `${pageId} — ${t('placeholder.phase1Notice')}`
        }
      />
      {showFacePrivacy && (
        <div className="rounded-md border border-info/30 bg-info-bg p-3 text-xs text-info">
          {t('placeholder.facePrivacy')}
        </div>
      )}
      <EmptyState
        title={`${t(titleKey)} (${pageId})`}
        description={t('placeholder.phase1Notice')}
      />
    </div>
  );
}
