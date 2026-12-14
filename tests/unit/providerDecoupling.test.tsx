import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type {
  AppDataSnapshot,
  DataProvider,
  FaceDataSnapshot,
  FaceServiceProvider,
} from '@/domain/contracts/providers';
import { AppProvider } from '@/app/providers/AppContext';
import { DevicesPage } from '@/features/devices/DevicesPage';
import { buildMockDataset } from '@/data/mocks/scenarios';

/**
 * Regression test (Task 02): Proves business pages consume DataProvider/FaceServiceProvider
 * abstractions directly without requiring MockSimulationEngine or DemoSimulationController.
 */
describe('Provider Architecture Decoupling Regression (TC-P2.1-ARCH-01)', () => {
  it('DevicesPage operates cleanly against a custom non-mock DataProvider with demoController=null', async () => {
    const user = userEvent.setup();
    const base = buildMockDataset('normal-online');
    const sendSpy = vi.fn().mockResolvedValue(base.commands[0]);

    const snapshot: AppDataSnapshot = {
      nowMs: base.home.createdAt + 86_400_000 * 30,
      home: base.home,
      user: base.user,
      member: base.member,
      devices: base.devices,
      sensors: base.sensors,
      telemetrySeries: base.telemetrySeries,
      commands: base.commands,
      diagnostics: base.diagnostics,
      notifications: base.notifications,
      automations: base.automations,
      members: [
        { member: base.member, displayName: base.user.displayName, email: base.user.email },
      ],
      auditLogs: base.auditLogs,
      systemEvents: base.systemEvents,
    };

    const faceSnapshot: FaceDataSnapshot = {
      faceUsers: base.faceUsers,
      faceRequests: base.faceRequests,
      accessEvents: base.accessEvents,
      faceService: base.diagnostics.faceService,
      cooldownActive: false,
    };

    const customDataProvider: DataProvider = {
      mode: 'firebase',
      isSimulated: false,
      subscribe: () => () => {},
      getSnapshot: () => snapshot,
      getHomeProfile: async () => snapshot.home,
      getCurrentUser: async () => ({ profile: snapshot.user, member: snapshot.member }),
      getDevices: async () => snapshot.devices,
      getDeviceById: async (id) => snapshot.devices.find((d) => d.deviceId === id),
      getSensors: async () => snapshot.sensors,
      getTelemetrySeries: async () => snapshot.telemetrySeries,
      getCommands: async () => snapshot.commands,
      sendDeviceCommand: sendSpy,
      getSystemDiagnostics: async () => snapshot.diagnostics,
      getNotifications: async () => snapshot.notifications,
      markNotificationRead: async () => {},
      markAllNotificationsRead: async () => {},
      getAutomations: async () => snapshot.automations,
      upsertAutomation: async () => {},
      deleteAutomation: async () => {},
      getMembers: async () => [snapshot.member],
      upsertMember: async () => {},
      toggleMemberStatus: async () => {},
      updateUserProfile: async () => {},
      getAuditLogs: async () => snapshot.auditLogs,
      getSystemEvents: async () => snapshot.systemEvents,
    };

    const customFaceProvider: FaceServiceProvider = {
      isSimulated: false,
      subscribe: () => () => {},
      getSnapshot: () => faceSnapshot,
      getFaceUsers: async () => faceSnapshot.faceUsers,
      getFaceRequests: async () => faceSnapshot.faceRequests,
      getAccessEvents: async () => faceSnapshot.accessEvents,
      getFaceServiceDiagnostics: async () => faceSnapshot.faceService,
      requestEnrollment: async () => faceSnapshot.faceRequests[0]!,
      requestActivation: async () => faceSnapshot.faceRequests[0]!,
      requestDeletion: async () => faceSnapshot.faceRequests[0]!,
    };

    render(
      <AppProvider
        initialBundle={{
          mode: 'firebase',
          isDemoArtifact: false,
          dataProvider: customDataProvider,
          faceServiceProvider: customFaceProvider,
          demoController: null,
        }}
      >
        <MemoryRouter>
          <DevicesPage />
        </MemoryRouter>
      </AppProvider>
    );

    const lampCard = screen.getByTestId('device-card-lamp-01');
    expect(lampCard).toBeInTheDocument();

    const toggleBtn = lampCard.querySelector('button');
    expect(toggleBtn).not.toBeNull();
    await user.click(toggleBtn!);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({ deviceId: 'lamp-01', power: 'OFF' })
    );
  });
});
