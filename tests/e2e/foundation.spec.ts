import { test, expect } from '@playwright/test';

const EVIDENCE_DIR = 'reports/phase-1/evidence';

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

test.describe('Phase 1 Foundation E2E & Visual Verification', () => {
  test('renders all 15 approved routes and Not Found route without crashing', async ({ page }) => {
    for (const route of ALL_15_ROUTES) {
      await page.goto(route);
      await expect(page.getByTestId('demo-mode-banner')).toBeVisible();
    }
    await page.goto('/does-not-exist-404');
    await expect(page.getByTestId('not-found-page')).toBeVisible();
  });

  test('supports sidebar navigation, collapse/expand, browser Back/Forward, and role guards', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Expanded sidebar screenshot
    await page.screenshot({ path: `${EVIDENCE_DIR}/05-sidebar-expanded.png`, fullPage: false });

    // Collapse sidebar
    await page.getByRole('button', { name: /Thu gọn thanh bên|Collapse sidebar/i }).click();
    await expect(page.getByTestId('desktop-sidebar')).toHaveAttribute('data-collapsed', 'true');
    await page.screenshot({ path: `${EVIDENCE_DIR}/06-sidebar-collapsed.png`, fullPage: false });

    // Expand again
    await page.getByRole('button', { name: /Mở rộng thanh bên|Expand sidebar/i }).click();
    await expect(page.getByTestId('desktop-sidebar')).toHaveAttribute('data-collapsed', 'false');

    // Navigate via sidebar & test Back/Forward
    await page.getByRole('link', { name: /Điều khiển thiết bị|Device Control/i }).click();
    await expect(page).toHaveURL(/\/devices$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/devices$/);

    // Mock role restriction (VIEWER cannot access /users)
    await page
      .getByRole('combobox', { name: /Vai trò mô phỏng|Simulated role/i })
      .selectOption('VIEWER');
    await page.goto('/users');
    await expect(page.getByTestId('permission-denied-view')).toBeVisible();
  });

  test('supports Light/Dark theme persistence and VI/EN localization persistence + screenshots', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Light mode + Vietnamese screenshot
    await page.getByRole('button', { name: /^Sáng$|^Light$/i }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.screenshot({
      path: `${EVIDENCE_DIR}/01-desktop-overview-light.png`,
      fullPage: true,
    });
    await page.screenshot({ path: `${EVIDENCE_DIR}/08-vietnamese-interface.png`, fullPage: false });

    // Dark mode + persistence across reload
    await page.getByRole('button', { name: /^Tối$|^Dark$/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.screenshot({ path: `${EVIDENCE_DIR}/02-desktop-overview-dark.png`, fullPage: true });

    // Switch back to Light & English + persistence
    await page.getByRole('button', { name: /^Sáng$|^Light$/i }).click();
    await page.getByRole('combobox', { name: /Ngôn ngữ|Language/i }).selectOption('en');
    await expect(page.getByRole('heading', { name: 'System Overview' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'System Overview' })).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE_DIR}/09-english-interface.png`, fullPage: false });

    // Representative states screenshot (loading, empty, error, offline)
    await page.goto('/?statePreview=all');
    await expect(page.getByTestId('state-preview-showcase')).toBeVisible();
    await page.screenshot({ path: `${EVIDENCE_DIR}/10-representative-states.png`, fullPage: true });
  });

  test('responsive layout has zero horizontal overflow across all 6 viewports + mobile/tablet screenshots', async ({
    page,
  }) => {
    const viewports = [
      { width: 360, height: 800, shot: '03-mobile-overview.png', testDrawer: true },
      { width: 390, height: 844 },
      { width: 768, height: 1024, shot: '04-tablet-overview.png' },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('device-card-lamp-01')).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasHorizontalOverflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);

      if (vp.shot) {
        await page.screenshot({ path: `${EVIDENCE_DIR}/${vp.shot}`, fullPage: true });
      }
      if (vp.testDrawer) {
        await page
          .getByRole('button', { name: /Mở menu điều hướng|Open navigation menu/i })
          .click();
        await expect(page.getByTestId('mobile-drawer')).toBeVisible();
        await page.screenshot({ path: `${EVIDENCE_DIR}/07-mobile-drawer.png`, fullPage: false });
      }
    }
  });
});
