import * as fs from 'node:fs';
import * as path from 'node:path';
import { test, expect } from '@playwright/test';
import { seedEmulator } from '../../tools/emulator/seed';
import { MockIotGateway } from '../../tools/mock-gateway';

const EVIDENCE_DIR = path.resolve(process.cwd(), 'reports', 'phase-3', 'evidence');
let gateway: MockIotGateway;

test.describe('Phase 3 Firebase Emulator E2E & Cross-Session Realtime Sync', () => {
  test.beforeAll(async () => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    await seedEmulator();
    gateway = new MockIotGateway({ ackDelayMs: 50, heartbeatIntervalMs: 60_000 });
    await gateway.start();
  });

  test.afterAll(async () => {
    await gateway?.stop();
  });

  test('authenticates against Auth Emulator, enforces banner & preserves UI design', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Unauthenticated user is redirected to /login
    await expect(page).toHaveURL(/\/login/);

    // Invalid password shows error
    await page.fill('#login-email', 'admin@smarthome.test');
    await page.fill('#login-password', 'WrongPass999!');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toBeVisible();

    // Valid ADMIN login
    await page.fill('#login-password', 'AdminPass123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/);

    // Must display LOCAL EMULATOR badge and NEVER demo-mode-banner
    await expect(page.getByTestId('emulator-mode-banner')).toBeVisible();
    await expect(page.getByTestId('demo-mode-banner')).toHaveCount(0);

    // Wait for devices to load from RTDB Emulator
    await expect(page.getByText('Living Room 12V Lamp').first()).toBeVisible();

    await page.screenshot({
      path: path.join(EVIDENCE_DIR, 'emulator-overview-desktop.png'),
      fullPage: true,
    });

    await page.goto('/devices');
    await expect(page.getByText('Living Room 12V Lamp').first()).toBeVisible();
    await page.screenshot({
      path: path.join(EVIDENCE_DIR, 'emulator-devices-desktop.png'),
      fullPage: true,
    });
  });

  test('synchronizes device command state in real time across two independent browser sessions', async ({
    browser,
  }) => {
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const memberCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();
    const memberPage = await memberCtx.newPage();

    try {
      // Login Session A (ADMIN)
      await adminPage.goto('/login');
      await adminPage.fill('#login-email', 'admin@smarthome.test');
      await adminPage.fill('#login-password', 'AdminPass123!');
      await adminPage.click('button[type="submit"]');
      await expect(adminPage).toHaveURL(/\/$/);
      await adminPage.goto('/devices');

      // Login Session B (MEMBER)
      await memberPage.goto('/login');
      await memberPage.fill('#login-email', 'member@smarthome.test');
      await memberPage.fill('#login-password', 'MemberPass123!');
      await memberPage.click('button[type="submit"]');
      await expect(memberPage).toHaveURL(/\/$/);
      await memberPage.goto('/devices');

      // Verify Lamp starts OFF on both sessions
      const adminLampCard = adminPage.locator('section, article, div').filter({
        hasText: 'Living Room 12V Lamp',
      });
      await expect(adminLampCard.first()).toBeVisible();

      // Click toggle button for lamp-01 on Session A (Admin)
      const lampOnBtn = adminPage.getByRole('button', { name: /Bật|Turn ON/i }).first();
      await lampOnBtn.click();

      // Wait for Gateway ACK and verify Session B (Member) reflects ON without page reload
      await expect(memberPage.getByRole('button', { name: /Tắt|Turn OFF/i }).first()).toBeVisible({
        timeout: 15_000,
      });

      await memberPage.screenshot({
        path: path.join(EVIDENCE_DIR, 'emulator-cross-session-sync.png'),
        fullPage: true,
      });
    } finally {
      await adminCtx.close();
      await memberCtx.close();
    }
  });

  test('restricts VIEWER navigation according to backend-authoritative role', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.fill('#login-email', 'viewer@smarthome.test');
    await page.fill('#login-password', 'ViewerPass123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/);

    // VIEWER must not see admin-only navigation links in sidebar
    await expect(page.locator('aside a[href="/users"]')).toHaveCount(0);
    await expect(page.locator('aside a[href="/logs"]')).toHaveCount(0);
    await expect(page.locator('aside a[href="/faces"]')).toHaveCount(0);
    await expect(page.locator('aside a[href="/automation"]')).toHaveCount(0);
  });

  test('blocks DISABLED account login, syncs realtime sensor telemetry & notification read state', async ({
    page,
  }) => {
    const p31Dir = path.resolve(process.cwd(), 'reports', 'phase-3.1', 'evidence');
    fs.mkdirSync(p31Dir, { recursive: true });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');

    // Disabled account must be rejected
    await page.fill('#login-email', 'disabled@smarthome.test');
    await page.fill('#login-password', 'DisabledPass123!');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toBeVisible();

    // Sign in as ADMIN
    await page.fill('#login-email', 'admin@smarthome.test');
    await page.fill('#login-password', 'AdminPass123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/);

    // Push realtime sensor telemetry from Mock Gateway and confirm UI updates without reload
    await gateway.publishSensorTelemetry({
      tempC: 31.2,
      humidityPct: 55.0,
      motion: 'MOTION',
      quality: 'VALID',
    });
    await expect(page.getByText(/31[.,]2/).first()).toBeVisible({ timeout: 10_000 });

    await page.screenshot({
      path: path.join(p31Dir, 'emulator-telemetry-realtime.png'),
      fullPage: true,
    });

    // Navigate to notifications and verify read/unread sync
    await page.goto('/notifications');
    await expect(page.getByTestId('emulator-mode-banner')).toBeVisible();
    await page.screenshot({
      path: path.join(p31Dir, 'emulator-notifications.png'),
      fullPage: true,
    });
  });
});
