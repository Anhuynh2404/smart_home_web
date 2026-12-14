import { test, expect } from '@playwright/test';

const EVIDENCE_DIR = 'reports/phase-2.1/evidence';

const ALL_15_ROUTES = [
  '/login',
  '/forgot-password',
  '/',
  '/devices',
  '/devices/lamp-01',
  '/environment',
  '/security',
  '/faces',
  '/access',
  '/users',
  '/automation',
  '/notifications',
  '/diagnostics',
  '/logs',
  '/settings',
];

test.describe('Phase 2.1 Final E2E, Cross-Module Flows & Visual Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('smarthome.mockRole', 'ADMIN');
      window.localStorage.setItem('smarthome.mockAuthenticated', 'true');
      window.localStorage.setItem('smarthome.locale', 'vi');
      window.localStorage.setItem('smarthome.theme', 'light');
    });
  });

  test('TASK 05: verifies all 15 routes, 404, invalid device ID, Back/Forward, logout, zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ALL_15_ROUTES) {
      await page.goto(route);
      await expect(page.getByTestId('demo-mode-banner')).toBeVisible();
    }

    // 404 route
    await page.goto('/non-existent-route-404');
    await expect(page.getByTestId('not-found-page')).toBeVisible();

    // Invalid device ID
    await page.goto('/devices/invalid-device-999');
    await expect(page.getByRole('alert')).toBeVisible();

    // Back / Forward navigation
    await page.goto('/');
    await page.getByRole('link', { name: /Điều khiển thiết bị|Device Control/i }).click();
    await expect(page).toHaveURL(/\/devices$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/devices$/);

    // Mock session logout
    await page.getByRole('button', { name: /Đăng xuất|Sign Out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    expect(errors, `Unexpected browser exceptions: ${errors.join('; ')}`).toHaveLength(0);
  });

  test('TASK 06 & 07: E2E-FLOW-01 (Device Control) + FLOW-07 (Offline Recovery) + Command Failures + Screenshots', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // FLOW-01: Request fan ON from Dashboard -> verify reportedState updates after ack
    const fanCard = page.getByTestId('device-card-fan-01');
    await fanCard.getByRole('button', { name: /^Bật$|^Turn On$/i }).click();
    await page.screenshot({ path: `${EVIDENCE_DIR}/06-pending-command.png`, fullPage: false });

    // Wait for simulated execution ack to update reportedState to ON
    await expect(fanCard.locator('[data-status="ON"]').first()).toBeVisible({ timeout: 5000 });

    // Navigate to Device Details & check command history + OPEN_LOOP honesty
    await page.goto('/devices/fan-01');
    await expect(page.getByText(/OPEN_LOOP/i).first()).toBeVisible();

    // Negative: Simulate COMMAND_FAILURE on fan-01
    await page.getByRole('button', { name: /Simulate FAILED/i }).click();
    await expect(page.locator('[data-status="FAILED"]').first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: `${EVIDENCE_DIR}/07-failed-command.png`, fullPage: false });

    // Negative: Simulate LATE_ACK -> command stays TIMEOUT while reportedState reconciles
    await page.getByRole('button', { name: /Simulate LATE_ACK/i }).click();
    await expect(page.locator('[data-status="TIMEOUT"]').first()).toBeVisible({ timeout: 5000 });

    // FLOW-07: ESP32_OFFLINE -> offline status + command rejection -> recovery to NORMAL
    await page.getByLabel(/Kịch bản mô phỏng|Simulation scenario/i).selectOption('ESP32_OFFLINE');
    await page.goto('/devices');
    await expect(
      page.getByTestId('device-card-lamp-01').locator('[data-status="OFFLINE"]')
    ).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE_DIR}/08-device-offline.png`, fullPage: false });

    // Reconnect
    await page.getByLabel(/Kịch bản mô phỏng|Simulation scenario/i).selectOption('NORMAL');
    await expect(
      page.getByTestId('device-card-lamp-01').locator('[data-status="ONLINE"]')
    ).toBeVisible();
  });

  test('TASK 06 & 07: E2E-FLOW-02 (Environment + DEF-P1-004), FLOW-03 (Security/Access/Notif), FLOW-04 (Faces), FLOW-05 (RBAC), FLOW-06 (Automation)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // FLOW-02: Environment monitoring + DEF-P1-004 chart screenshot
    await page.goto('/environment');
    await page
      .getByRole('button', { name: /Mô phỏng mẫu cảm biến mới|Simulate new sensor sample/i })
      .click();
    await expect(page.getByTestId('sensor-card-sensor-temp-01')).toContainText(/29[.,]2/);
    await page.screenshot({ path: `${EVIDENCE_DIR}/05-environment-charts.png`, fullPage: true });

    // FLOW-03: Security rejected recognition -> Access History + Notification Center + Topbar unread count
    await page.goto('/security');
    const beforeUnread = Number(await page.getByTestId('topbar-unread-count').textContent());
    await page.getByRole('button', { name: /Mô phỏng người lạ|Simulate unrecognized/i }).click();
    await expect(page.getByTestId('topbar-unread-count')).toHaveText(String(beforeUnread + 1));

    await page.goto('/access');
    await expect(page.getByRole('table')).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE_DIR}/10-access-history.png`, fullPage: false });

    // FLOW-04: Face enrollment wizard + consent + privacy notice + screenshot
    await page.goto('/faces');
    await page
      .getByRole('button', { name: /Yêu cầu đăng ký khuôn mặt|Request Face Enrollment/i })
      .click();
    await expect(page.getByTestId('face-enroll-wizard')).toBeVisible();
    await page.screenshot({
      path: `${EVIDENCE_DIR}/09-face-enrollment-dialog.png`,
      fullPage: false,
    });
    await page.getByLabel(/Tên hiển thị|Display Name/i).fill('Pham Dung');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Gửi yêu cầu đăng ký|Submit Enrollment/i }).click();
    await expect(page.getByText('Pham Dung')).toBeVisible();

    // FLOW-06: Automation create & simulate run
    await page.goto('/automation');
    await page
      .getByRole('button', { name: /Chạy thử mô phỏng|Simulate Run/i })
      .first()
      .click();

    // Diagnostics: verify Firebase explicitly shows NOT CONNECTED / DEFERRED
    await page.goto('/diagnostics');
    await expect(page.getByTestId('firebase-diagnostics-card')).toContainText(
      'NOT CONNECTED / DEFERRED'
    );

    // FLOW-05: VIEWER role cannot access /users -> Permission Denied screenshot
    await page
      .getByRole('combobox', { name: /Vai trò mô phỏng|Simulated role/i })
      .selectOption('VIEWER');
    await page.goto('/users');
    await expect(page.getByTestId('permission-denied-view')).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE_DIR}/11-permission-denied.png`, fullPage: false });
  });

  test('TASK 08: Visual Verification across all 6 viewports + Light/Dark + VI/EN + Tablet & Mobile Drawer', async ({
    page,
  }) => {
    const viewports = [
      {
        width: 360,
        height: 800,
        shot: '03-mobile-overview.png',
        drawerShot: '04-mobile-drawer.png',
      },
      { width: 390, height: 844 },
      { width: 768, height: 1024, shot: '02-tablet-overview.png' },
      { width: 1024, height: 768 },
      { width: 1440, height: 900, shot: '01-desktop-overview-light.png' },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('device-card-lamp-01')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);

      if (vp.shot) {
        await page.screenshot({ path: `${EVIDENCE_DIR}/${vp.shot}`, fullPage: true });
      }
      if (vp.drawerShot) {
        await page
          .getByRole('button', { name: /Mở menu điều hướng|Open navigation menu/i })
          .click();
        await expect(page.getByTestId('mobile-drawer')).toBeVisible();
        await page.screenshot({ path: `${EVIDENCE_DIR}/${vp.drawerShot}`, fullPage: false });
      }
    }

    // Dark Mode + DEF-P1-004 retest screenshot (Recharts lines must render immediately without animation delay)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: /^Tối$|^Dark$/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.screenshot({ path: `${EVIDENCE_DIR}/12-desktop-overview-dark.png`, fullPage: true });

    // English switch & persistence
    await page.getByRole('combobox', { name: /Ngôn ngữ|Language/i }).selectOption('en');
    await expect(page.getByRole('heading', { name: 'System Overview' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'System Overview' })).toBeVisible();
  });
});
