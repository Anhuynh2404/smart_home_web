import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { DeviceCard } from '@/shared/components/DeviceCard';
import { SensorCard } from '@/shared/components/SensorCard';
import { LoadingState } from '@/shared/components/LoadingState';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { OfflineState } from '@/shared/components/OfflineState';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { buildMockDataset, MOCK_NOW_MS } from '@/data/mocks/scenarios';
import type { UiStatusBadgeValue } from '@/domain/entities';

describe('Reusable UI Components (TC-P1-COMP-01)', () => {
  it('renders all 11 mandatory StatusBadge states with accessible text', () => {
    const states: UiStatusBadgeValue[] = [
      'ONLINE',
      'OFFLINE',
      'ON',
      'OFF',
      'UNKNOWN',
      'PENDING',
      'SUCCESS',
      'FAILED',
      'TIMEOUT',
      'STALE',
      'WARNING',
    ];
    const { container } = render(
      <div>
        {states.map((s) => (
          <StatusBadge key={s} status={s} />
        ))}
      </div>
    );
    for (const s of states) {
      expect(container.querySelector(`[data-status="${s}"]`)).toBeInTheDocument();
    }
  });

  it('DeviceCard separates desired vs reported state and shows OPEN_LOOP note', () => {
    const ds = buildMockDataset('command-pending');
    render(
      <DeviceCard
        device={ds.devices[0]!}
        latestCommand={ds.commands[0]}
        nowMs={MOCK_NOW_MS}
        staleSeconds={30}
        canControl={true}
      />
    );
    expect(screen.getByText(/OPEN_LOOP/i)).toBeInTheDocument();
    // Toggle button must be disabled while command is PENDING/SENT
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('SensorCard renders invalid and stale sensor states honestly', () => {
    const invalidDs = buildMockDataset('sensor-invalid');
    const { rerender } = render(
      <SensorCard sensor={invalidDs.sensors[0]!} nowMs={MOCK_NOW_MS} staleSeconds={30} />
    );
    expect(screen.getByTestId('sensor-card-sensor-temp-01')).toHaveTextContent(
      /không hợp lệ|Invalid measurement/i
    );

    const staleDs = buildMockDataset('sensor-stale');
    rerender(<SensorCard sensor={staleDs.sensors[0]!} nowMs={MOCK_NOW_MS} staleSeconds={30} />);
    expect(screen.getByTestId('sensor-card-sensor-temp-01')).toHaveTextContent(/Dữ liệu cũ|Stale/i);
  });

  it('renders LoadingState, EmptyState, ErrorState (with retry), and OfflineState', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <div>
        <LoadingState />
        <EmptyState />
        <ErrorState onRetry={onRetry} />
        <OfflineState />
      </div>
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Thử lại|Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('ConfirmDialog enforces typed confirmation before enabling confirm button', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="Delete Face Data"
        description="Confirm local deletion"
        requiredConfirmText="Nguyen An"
        destructive
        onConfirm={onConfirm}
      />
    );

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận|Confirm/i });
    expect(confirmBtn).toBeDisabled();

    const input = screen.getByRole('textbox');
    await user.type(input, 'Nguyen An');
    expect(confirmBtn).toBeEnabled();

    await user.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
