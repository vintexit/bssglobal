import { expect, test } from '@playwright/test';

/**
 * Section 1 acceptance: exact 3-zone shell at real mobile widths —
 * zero header/nav overlap and zero clipped cards at 360px and 430px.
 * Plus: light/dark glass, RBAC locks, and the wizard checkout flow.
 */

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 430, height: 932 },
];

for (const viewport of VIEWPORTS) {
  test.describe(`viewport ${viewport.width}px`, () => {
    test.use({ viewport });

    test('3-zone shell: no overlap, full bottom clearance, no clipped cards', async ({ page }) => {
      await page.goto('/');
      const header = page.getByTestId('app-header');
      const nav = page.getByTestId('bottom-nav');
      const scroller = page.getByTestId('scroll-viewport');

      await expect(header).toBeVisible();
      await expect(nav).toBeVisible();
      await expect(scroller).toBeVisible();

      const headerBox = (await header.boundingBox())!;
      const navBox = (await nav.boundingBox())!;
      const scrollerBox = (await scroller.boundingBox())!;

      // Exact zone geometry from the engineering rules
      expect(headerBox.height).toBeCloseTo(56, 0);
      expect(navBox.height).toBeCloseTo(64, 0);

      // Header never overlaps the scroll viewport (zones stack in flex flow)
      expect(headerBox.y + headerBox.height).toBeLessThanOrEqual(scrollerBox.y + 1);

      // Floating capsule sits 12px (bottom-3) above the bottom edge
      expect(navBox.y + navBox.height).toBeCloseTo(viewport.height - 12, 0);

      // Full 96px bottom clearance reserved inside the scroller
      const paddingBottom = await scroller.evaluate(
        (el) => parseFloat(getComputedStyle(el).paddingBottom),
      );
      expect(paddingBottom).toBeGreaterThanOrEqual(96);

      // No horizontal clipping anywhere
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowX).toBeLessThanOrEqual(0);
      const scrollerOverflow = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(scrollerOverflow).toBeLessThanOrEqual(0);

      // Cards are horizontally contained inside the viewport column
      const cards = await page.getByTestId('portal-card').all();
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        const box = (await card.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(scrollerBox.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(scrollerBox.x + scrollerBox.width + 1);
      }

      // Scrolled to the top: first card clears the fixed header
      await scroller.evaluate((el) => el.scrollTo(0, 0));
      await page.waitForTimeout(250);
      const firstBox = (await page.getByTestId('portal-card').first().boundingBox())!;
      expect(firstBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);

      // Scrolled to the bottom: the end of the last card is reachable in the
      // visible band — nothing is clipped or hidden under the capsule
      await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(250);
      const lastBox = (await cards[cards.length - 1]!.boundingBox())!;
      expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(navBox.y + 1);
      expect(lastBox.y + lastBox.height).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
    });

    test('portals live at separate URLs and staff links navigate between them', async ({ page }) => {
      // Each portal has its own address — no internal portal buttons on the client site.
      await page.goto('/cockpit?demo=true');
      await expect(page.getByTestId('call-card').first()).toBeVisible();

      await page.goto('/admin?demo=true');
      await expect(page.getByTestId('revenue-period-today')).toBeVisible();
      // client site exposes no portal/role controls
      await page.goto('/');
      await expect(page.getByTestId('client-open-wizard')).toBeVisible();
      await expect(page.getByTestId('role-switcher')).toHaveCount(0);
      await expect(page.getByTestId('portal-link-admin')).toHaveCount(0);

      // Staff portal links navigate client-side (SPA state survives)
      await page.goto('/admin?demo=true');
      await page.getByTestId('portal-link-cockpit').click();
      await expect(page).toHaveURL(/\/cockpit$/);
      await expect(page.getByTestId('call-card').first()).toBeVisible();

      await page.getByTestId('portal-link-client').click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByTestId('client-open-wizard')).toBeVisible();
    });
  });
}

test.describe('glass portals — theme, RBAC, and wizard flows', () => {
  test.use({ viewport: { width: 430, height: 932 } });

  test('light/dark toggle flips the reflective glass canvas', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByTestId('theme-toggle')).toBeVisible();

    const root = page.locator('[data-theme]').first();
    await expect(root).toHaveAttribute('data-theme', 'light');

    await page.getByTestId('theme-toggle').click();
    await expect(root).toHaveAttribute('data-theme', 'dark');

    await page.getByTestId('theme-toggle').click();
    await expect(root).toHaveAttribute('data-theme', 'light');
  });

  test('RBAC: super admin sees gateway registry, consultant sees the lock', async ({ page }) => {
    await page.goto('/cockpit?demo=true');
    await page.getByTestId('nav-item-gateway').click();
    await expect(page.getByText(/Supabase PostgreSQL/)).toBeVisible();

    await page.getByTestId('role-switcher').click();
    await page.getByTestId('role-option-visa_consultant').click();
    await page.getByTestId('nav-item-gateway').click();
    await expect(page.getByText(/Super Admin exclusive/)).toBeVisible();

    // Skill Studio editing is locked for consultants too
    await page.getByTestId('nav-item-skills').click();
    await expect(page.getByTestId('edit-ai-skills')).toBeDisabled();
  });

  test('OCR wizard + checkout lands a live order', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('client-open-wizard').click();
    await expect(page.getByTestId('application-wizard')).toBeVisible();

    await page.getByTestId('wizard-ocr-scan').click();
    await expect(page.getByTestId('applicant-fullName')).toHaveValue('Demo Traveler', { timeout: 3000 });

    await page.getByTestId('client-checkout').click();
    await expect(page.getByTestId('wizard-success')).toBeVisible();
    // order id lives inside the success card (scoped to avoid the toast)
    await expect(page.getByTestId('wizard-success').getByText(/BSS-90/)).toBeVisible();

    await page.getByTestId('wizard-done').click();
    await expect(page.getByTestId('application-wizard')).toBeHidden();
  });

  test('My Trips shows pizza-tracker milestones for seeded trips', async ({ page }) => {
    await page.goto('/?demo=true');
    // personal history is account-gated — demo login first
    await page.getByTestId('auth-open-btn').click();
    await page.getByTestId('demo-login-btn').click();
    await page.getByTestId('nav-item-trips').click();
    await expect(page.getByTestId('trip-id').first()).toBeVisible();
    await expect(page.getByText('BSS-90421')).toBeVisible();
    await expect(page.getByTestId('milestone-done').first()).toBeVisible();
    await expect(page.getByTestId('milestone-upcoming').first()).toBeVisible();
  });
});
