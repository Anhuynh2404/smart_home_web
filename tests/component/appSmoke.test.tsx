import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProvider } from '@/app/providers/AppContext';
import { AppRouter } from '@/app/router/AppRouter';

describe('Full App Smoke Render (TC-P2.1-SMOKE-01)', () => {
  it('renders AppProvider + AppRouter without hitting ErrorBoundary', () => {
    render(
      <AppProvider>
        <AppRouter />
      </AppProvider>
    );
    expect(screen.getByTestId('demo-mode-banner')).toBeInTheDocument();
    expect(screen.getByTestId('device-card-lamp-01')).toBeInTheDocument();
  });
});
