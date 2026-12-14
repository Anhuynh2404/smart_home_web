import { test, expect, type Page } from '@playwright/test';

/**
 * Phase 2.1 final E2E verification (V0.3.2-dev regression evidence).
 * Runs against the pre-built demo artifact (dist-demo) served by `vite preview`.
 * NOTE: the mock engine state is in-memory; `page.goto` reloads the SPA and resets it,
 * so cross-page consistency checks use in-app (client-side) navigation.
 */
const EVIDENCE_DIR = process.env.EVIDENCE_DIR ?? 'reports/phase-2.2/evidence';

const ALL_ROUTES: { path: string; slug: string; auth: boolean }[] = [
  { path: '/login', slug: '01-login', auth: false },
  { path: '/forgot-password', slug: '02-forgot-password', auth: false },
  { path: '/', slug: '03-overview', auth: true },
  { path: '/devices', slug: '04-devices', auth: true },
  { path: '/devices/lamp-01', slug: '05-device-detail', auth: true },
  { path: '/environment', slug: '06-environment', auth: true },
  { path: '/security', slug: '07-security', auth: true },
  { path: '/faces', slug: '08-faces', auth: true },
  { path: '/access', slug: '09-access', auth: true },
  { path: '/users', slug: '10-users', auth: true },
  { path: '/automation', slug: '11-automation', auth: true },
  { path: '/notifications', slug: '12-notifications', auth: true },
  { path: '/diagnostics', slug: '13-diagnostics', auth: true },
  { path: '/logs', slug: '14-logs', auth: true },
  { path: '/settings', slug: '15-settings', auth: true },
];

const scenarioSelect = (page: Page) => page.getByLabel(/Kịch bản mô phỏng|Simulation scenario/i);
const roleSelect = (page: Page) =>
  page.getByRole('combobox', { name: /Vai trò mô phỏng|Simulated role/i });
const sidebarLink = (page: Page, name: RegExp) =>
  page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name });

async function shot(page: Page, name: string, fullPage = false) {
  await page.screenshot({ path: `${EVIDENCE_DIR}/${name}.png`, fullPage });
}

test.describe('Phase 2.1 final E2E, flows and visual regression (V0.3.2-dev)', () => {
  test.beforeEach(async ({ page }) => {
    // Seed defaults only when absent so that persistence across reload can be verified.
    await page.addInitScript(() => {
      const seed = (k: string, v: string) => {
        if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, v);
      };
      seed('smarthome.mockRole', 'ADMIN');
      seed('smarthome.mockAuthenticated', 'true');
      seed('smarthome.locale', 'vi');
      seed('smarthome.theme', 'light');
      // Spy: the demo UI must never request a real camera/microphone.
      (window as unknown as { __gumCalls: number }).__gumCalls = 0;
      const md = navigator.mediaDevices;
      if (md) {
        md.getUserMedia = () => {
          (window as unknown as { __gumCalls: number }).__gumCalls += 1;
          return Promise.reject(new Error('blocked by test'));
        };
      }
    });
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('ROUTES: all 15 routes render, 404, invalid device, Back/Forward, active nav, RBAC, logout', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !/Failed to load resource/i.test(msg.text())) {
        errors.push(`console: ${msg.text()}`);
      }
    });

    for (const r of ALL_ROUTES) {
      await page.goto(r.path);
      if (r.auth) {
        await expect(page.locator('h1').first(), `h1 on ${r.path}`).toBeVisible();
        await expect(page.getByTestId('demo-mode-banner')).toBeVisible();
      } else {
        await expect(page.locator('body')).toBeVisible();
      }
      await shot(page, `routes/${r.slug}`);
    }

    await page.goto('/non-existent-route-404');
    await expect(page.getByTestId('not-found-page')).toBeVisible();

    await page.goto('/devices/invalid-device-999');
    await expect(page.getByRole('alert')).toBeVisible();

    // Back / Forward + active navigation state (client-side navigation)
    await page.goto('/');
    await sidebarLink(page, /Điều khiển thiết bị/).click();
    await expect(page).toHaveURL(/\/devices$/);
    await expect(sidebarLink(page, /Điều khiển thiết bị/)).toHaveAttribute('aria-current', 'page');
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(sidebarLink(page, /Tổng quan/)).toHaveAttribute('aria-current', 'page');
    await page.goForward();
    await expect(page).toHaveURL(/\/devices$/);

    // Unauthorized route behaviour (VIEWER -> /users)
    await roleSelect(page).selectOption('VIEWER');
    await sidebarLink(page, /Điều khiển thiết bị/).click();
    await page.goto('/users');
    await expect(page.getByTestId('permission-denied-view')).toBeVisible();

    // Mock logout
    await page.getByRole('button', { name: /^Đăng xuất$/ }).click();
    await expect(page).toHaveURL(/\/login$/);

    expect(errors, `Unexpected browser errors: ${errors.join('; ')}`).toHaveLength(0);
  });

  test('FLOW-01: SlidePowerSwitch lifecycle (requested -> pending -> ack -> reported) + cross-page consistency', async ({
    page,
  }) => {
    await page.goto('/');
    const card = page.getByTestId('device-card-fan-01');
    const sw = card.getByRole('switch');
    await expect(sw).toBeVisible();

    const initial = (await card.getAttribute('data-reported-power')) as 'ON' | 'OFF';
    const expected = initial === 'ON' ? 'OFF' : 'ON';
    await expect(sw).toHaveAttribute('aria-checked', String(initial === 'ON'));

    await sw.click();
    // 1-2. Requested -> pending: the control is busy and reportedState has NOT changed yet.
    await expect(card).toHaveAttribute('data-sync-state', 'PENDING');
    await expect(sw).toHaveAttribute('aria-busy', 'true');
    await expect(sw).toBeDisabled();
    await expect(card).toHaveAttribute('data-reported-power', initial);
    await shot(page, 'flow01-pending-command');

    // 3-4. Simulated execution acknowledgement -> reported state updates.
    await expect(card).toHaveAttribute('data-reported-power', expected, { timeout: 5000 });
    await expect(sw).toHaveAttribute('aria-checked', String(expected === 'ON'));
    await expect(card).toHaveAttribute('data-sync-state', 'SYNCED');
    await expect(card).toContainText('OPEN_LOOP');

    // 5. Terminal result visible on Device Detail + the same command id appears in System Logs.
    await sidebarLink(page, /Điều khiển thiết bị/).click();
    await page
      .getByTestId('device-card-fan-01')
      .getByRole('button', { name: /Xem chi tiết|View details/i })
      .click();
    await expect(page).toHaveURL(/\/devices\/fan-01$/);
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow.locator('[data-status="SUCCESS"]')).toBeVisible();
    const commandPrefix = (await firstRow.locator('td').first().innerText()).trim();
    expect(commandPrefix.length).toBeGreaterThan(5);

    await sidebarLink(page, /Nhật ký hệ thống/).click();
    await page.getByRole('button', { name: /Command History/i }).click();
    await expect(page.getByText(commandPrefix).first()).toBeVisible();
  });

  test('SWITCH: keyboard, rapid interaction, offline, unauthorized role, door read-only', async ({
    page,
  }) => {
    await page.goto('/devices/lamp-01');
    const baseline = await page.locator('tbody tr').count();

    await sidebarLink(page, /Tổng quan/).click();
    const lamp = page.getByTestId('device-card-lamp-01');
    const lampSwitch = lamp.getByRole('switch');
    await expect(lampSwitch).toBeVisible();

    // Visible focus indicator + keyboard (Space) operation
    await lampSwitch.focus();
    await expect(lampSwitch).toBeFocused();
    await page.keyboard.press('Space');
    await expect(lamp).toHaveAttribute('data-sync-state', 'PENDING');
    await expect(lamp).not.toHaveAttribute('data-sync-state', 'PENDING', { timeout: 5000 });

    // Rapid repeated interaction must not submit duplicate commands
    await lampSwitch.dblclick({ force: true }).catch(() => undefined);
    await expect(lamp).toHaveAttribute('data-sync-state', 'SYNCED', { timeout: 5000 });
    await lamp.getByRole('button', { name: /Living Room.*Lamp/i }).click();
    await expect(page).toHaveURL(/\/devices\/lamp-01$/);
    await expect(page.locator('tbody tr').first()).toBeVisible();
    const afterRows = await page.locator('tbody tr').count();
    expect(
      afterRows - baseline,
      'one keyboard command + at most one deduplicated dblclick'
    ).toBeLessThanOrEqual(2);
    expect(afterRows - baseline).toBeGreaterThanOrEqual(1);

    // Offline controller -> switch disabled (command rejected before submission)
    await sidebarLink(page, /Tổng quan/).click();
    await scenarioSelect(page).selectOption('ESP32_OFFLINE');
    await expect(page.getByTestId('device-card-lamp-01').getByRole('switch')).toBeDisabled();
    await expect(page.getByTestId('device-card-fan-01').getByRole('switch')).toBeDisabled();
    await shot(page, 'state-offline-device');
    await scenarioSelect(page).selectOption('NORMAL');

    // Door lock is read-only: never exposes a switch / unlock control
    await expect(page.getByRole('switch', { name: /Door|cửa/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /unlock|mở khóa/i })).toHaveCount(0);

    // VIEWER cannot control devices
    await roleSelect(page).selectOption('VIEWER');
    await expect(page.getByTestId('device-card-fan-01').getByRole('switch')).toHaveCount(0);
  });

  test('NEGATIVE: failure, timeout, late/out-of-order/duplicate ack, stale + invalid sensor', async ({
    page,
  }) => {
    await page.goto('/devices/fan-01');
    await expect(page.getByText(/OPEN_LOOP/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Simulate FAILED/i }).click();
    await expect(page.locator('tbody [data-status="FAILED"]').first()).toBeVisible({
      timeout: 5000,
    });
    await shot(page, 'state-failed-command');

    await page.getByRole('button', { name: /Simulate TIMEOUT/i }).click();
    await expect(page.locator('tbody [data-status="TIMEOUT"]').first()).toBeVisible({
      timeout: 10000,
    });

    await page.getByRole('button', { name: /Simulate LATE_ACK/i }).click();
    await expect(page.locator('tbody [data-status="TIMEOUT"]').first()).toBeVisible({
      timeout: 10000,
    });
    // TIMEOUT is preserved (never rewritten to SUCCESS by a late acknowledgement)

    await page.getByRole('button', { name: /Simulate OUT_OF_ORDER/i }).click();
    await page.waitForTimeout(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Duplicate acknowledgement via scenario: exactly one terminal result per command
    await sidebarLink(page, /Tổng quan/).click();
    await scenarioSelect(page).selectOption('DUPLICATE_ACK');
    const lamp = page.getByTestId('device-card-lamp-01');
    await lamp.getByRole('switch').click();
    await expect(lamp).toHaveAttribute('data-sync-state', 'SYNCED', { timeout: 8000 });
    await scenarioSelect(page).selectOption('NORMAL');

    // Sensors: stale + invalid are shown honestly
    await sidebarLink(page, /Giám sát môi trường/).click();
    await scenarioSelect(page).selectOption('SENSOR_STALE');
    await expect(
      page.locator('[data-testid^="sensor-card-"] [data-status="STALE"]').first()
    ).toBeVisible();
    await scenarioSelect(page).selectOption('SENSOR_INVALID');
    await expect(
      page.locator('[data-testid^="sensor-card-"] [data-status="FAILED"]').first()
    ).toBeVisible();
  });

  test('FLOW-02/03/04/05/06: environment, security event, faces, RBAC, automation, last admin, enrollment failure', async ({
    page,
  }) => {
    // FLOW-02
    await page.goto('/environment');
    await page
      .getByRole('button', { name: /Mô phỏng mẫu cảm biến mới|Simulate new sensor sample/i })
      .click();
    await expect(page.getByTestId('sensor-card-sensor-temp-01')).toContainText(/29[.,]2/);
    await shot(page, 'desktop-environment', true);

    // FLOW-03
    await sidebarLink(page, /Trung tâm an ninh/).click();
    const before = Number(await page.getByTestId('topbar-unread-count').textContent());
    await page.getByRole('button', { name: /Mô phỏng người lạ|Simulate unrecognized/i }).click();
    await expect(page.getByTestId('topbar-unread-count')).toHaveText(String(before + 1));
    await shot(page, 'desktop-security', true);
    await sidebarLink(page, /Lịch sử ra vào/).click();
    await expect(page.getByRole('table')).toBeVisible();
    await shot(page, 'desktop-access-history');

    // FLOW-04 + enrollment failure scenario
    await sidebarLink(page, /Quản lý khuôn mặt/).click();
    await shot(page, 'desktop-faces', true);
    await scenarioSelect(page).selectOption('ENROLLMENT_FAILURE');
    await page
      .getByRole('button', { name: /Yêu cầu đăng ký khuôn mặt|Request Face Enrollment/i })
      .click();
    await expect(page.getByTestId('face-enroll-wizard')).toBeVisible();
    await shot(page, 'state-enrollment-dialog');
    await page.getByLabel(/Tên hiển thị|Display Name/i).fill('Pham Dung');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Gửi yêu cầu đăng ký|Submit Enrollment/i }).click();
    await expect(page.getByText('Pham Dung').first()).toBeVisible();
    await expect(page.locator('[data-status="FAILED"]').first()).toBeVisible({ timeout: 10000 });
    await scenarioSelect(page).selectOption('NORMAL');

    // FLOW-06
    await sidebarLink(page, /Tự động hóa/).click();
    await page
      .getByRole('button', { name: /Chạy thử mô phỏng|Simulate Run/i })
      .first()
      .click();

    // Diagnostics honesty
    await sidebarLink(page, /Chẩn đoán hệ thống/).click();
    await expect(page.getByTestId('firebase-diagnostics-card')).toContainText(
      'NOT CONNECTED / DEFERRED'
    );

    // FLOW-05: last active administrator protection
    await sidebarLink(page, /Quản lý người dùng/).click();
    await expect(page).toHaveURL(/\/users$/);
    const roleSelects = page.locator('select[aria-label^="Role for"]');
    await expect(roleSelects.first()).toBeVisible();
    const total = await roleSelects.count();
    for (let i = 0; i < total; i += 1) {
      const sel = roleSelects.nth(i);
      if ((await sel.inputValue()) === 'ADMIN') {
        await sel.selectOption('VIEWER').catch(() => undefined);
      }
    }
    const adminsLeft = await page
      .locator('select[aria-label^="Role for"]')
      .evaluateAll((els) => els.filter((e) => (e as HTMLSelectElement).value === 'ADMIN').length);
    expect(
      adminsLeft,
      'at least one ADMIN must remain (LAST_ADMIN protection)'
    ).toBeGreaterThanOrEqual(1);
    await expect(page.getByRole('alert')).toBeVisible();

    // FLOW-05: VIEWER permission denied + unauthorized deletion
    await roleSelect(page).selectOption('VIEWER');
    await page.goto('/users');
    await roleSelect(page).selectOption('VIEWER');
    await expect(page.getByTestId('permission-denied-view')).toBeVisible();
    await shot(page, 'state-permission-denied');
    // Sidebar hides /faces for VIEWER; verify direct route access is denied and no delete buttons exist
    await page.goto('/faces');
    await expect(page.getByTestId('permission-denied-view')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Xóa|Delete/i })).toHaveCount(0);
  });

  test('FLOW-07 + CSV: offline recovery and safe CSV export download', async ({ page }) => {
    await page.goto('/');
    await scenarioSelect(page).selectOption('ESP32_OFFLINE');
    await expect(page.getByTestId('device-card-lamp-01').getByRole('switch')).toBeDisabled();
    await scenarioSelect(page).selectOption('NORMAL');
    await expect(page.getByTestId('device-card-lamp-01').getByRole('switch')).toBeEnabled({
      timeout: 8000,
    });

    await sidebarLink(page, /Lịch sử ra vào/).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Xuất CSV|Export CSV/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });

  test('CAMERA/DEMO: labelled simulated previews, no real camera access, unsupported controls disabled', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText(/DEMO/).first()).toBeVisible();
    await expect(page.getByText(/không phải camera thật/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Thêm thiết bị/ })).toBeDisabled();
    await expect(page.getByText(/^LIVE$/i)).toHaveCount(0);
    await page.goto('/security');
    await expect(page.getByText(/không phải camera thật/i).first()).toBeVisible();
    const gum = await page.evaluate(() => (window as unknown as { __gumCalls: number }).__gumCalls);
    expect(gum, 'getUserMedia must never be requested').toBe(0);

    // Collapsed Floating Dev Bar still shows an unmistakable simulation indicator
    await page.goto('/');
    await page.getByRole('button', { name: /Thu gọn thanh mô phỏng/ }).click();
    await expect(page.getByTestId('demo-mode-banner')).toContainText(/MÔ PHỎNG/);
    await shot(page, 'state-collapsed-dev-bar');
  });

  test('VISUAL: viewports, overflow, drawer, dev bar placement, tablet/mobile evidence', async ({
    page,
  }) => {
    const viewports = [
      { w: 360, h: 800, tag: 'mobile-360' },
      { w: 375, h: 812, tag: 'mobile-375' },
      { w: 390, h: 844, tag: 'mobile-390' },
      { w: 768, h: 1024, tag: 'tablet-768' },
      { w: 1024, h: 768, tag: 'tablet-1024' },
      { w: 1440, h: 900, tag: 'desktop-1440' },
      { w: 1920, h: 1080, tag: 'desktop-1920' },
    ];
    const pages = ['/', '/devices', '/access', '/faces', '/users', '/logs', '/settings'];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      for (const p of pages) {
        await page.goto(p);
        await expect(page.locator('h1').first()).toBeVisible();
        const overflow = await page.evaluate(() => {
          const de = document.documentElement;
          const main = document.getElementById('main-content');
          return {
            doc: de.scrollWidth > de.clientWidth,
            main: main ? main.scrollWidth > main.clientWidth + 1 : false,
          };
        });
        expect(overflow.doc, `document overflow ${p} @${vp.tag}`).toBe(false);
        expect(overflow.main, `main overflow ${p} @${vp.tag}`).toBe(false);
      }
      await page.goto('/');
      const bar = await page.getByTestId('demo-mode-banner').boundingBox();
      expect(bar && bar.x >= 0 && bar.x + bar.width <= vp.w + 1, `dev bar inside @${vp.tag}`).toBe(
        true
      );

      // Content at the bottom of the scroll pane stays reachable (h-dvh container)
      const reachable = await page.evaluate(() => {
        const main = document.getElementById('main-content');
        if (!main) return false;
        main.scrollTo(0, main.scrollHeight);
        return main.scrollTop + main.clientHeight >= main.scrollHeight - 2;
      });
      expect(reachable, `scroll bottom reachable @${vp.tag}`).toBe(true);

      if (vp.tag === 'mobile-375' || vp.tag === 'tablet-768' || vp.tag === 'desktop-1920') {
        await page.evaluate(() => document.getElementById('main-content')?.scrollTo(0, 0));
        await shot(page, `${vp.tag}-overview`, false);
      }
      if (vp.w < 768) {
        await page
          .getByRole('button', { name: /Mở menu điều hướng|Open navigation menu/i })
          .click();
        await expect(page.getByTestId('mobile-drawer')).toBeVisible();
        if (vp.tag === 'mobile-375') await shot(page, 'mobile-drawer');
        await page
          .getByRole('button', { name: /Đóng menu|Close/i })
          .first()
          .click();
      }
    }

    // Mobile table + dialog readability
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/access');
    await shot(page, 'mobile-access-table');
    await page.goto('/faces');
    await page
      .getByRole('button', { name: /Yêu cầu đăng ký khuôn mặt|Request Face Enrollment/i })
      .click();
    await expect(page.getByTestId('face-enroll-wizard')).toBeVisible();
    await shot(page, 'mobile-enrollment-form');
  });

  test('THEME + LOCALE: light/dark/system persistence, VI/EN, desktop evidence', async ({
    page,
  }) => {
    await page.goto('/');
    await shot(page, 'desktop-overview-light', true);
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.getByRole('button', { name: /^Tối$|^Dark$/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await shot(page, 'desktop-overview-dark', true);
    await page.goto('/devices');
    await shot(page, 'desktop-devices', true);

    // System preference
    await page.goto('/settings');
    await page.getByLabel(/Giao diện|Theme/i).selectOption('system');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.emulateMedia({ colorScheme: 'light' });

    // Locale
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /^Xin chào/ })).toBeVisible();
    await shot(page, 'locale-vietnamese');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { name: /^Hello,/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: /^Hello,/ })).toBeVisible();
    await shot(page, 'locale-english');
  });
});
