import { expect, test } from '@playwright/test';

/**
 * Section 1 acceptance: exact 3-zone shell at real mobile widths —
 * zero header/nav overlap and zero clipped cards at 360px and 430px.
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

      // Scrolled to the bottom: last card is fully above the floating nav —
      // nothing is clipped or hidden under the capsule
      await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(250);
      const lastBox = (await cards[cards.length - 1]!.boundingBox())!;
      expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(navBox.y + 1);
      expect(lastBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
    });

    test('portal switcher swaps all three portals', async ({ page }) => {
      await page.goto('/');

      await page.getByTestId('portal-segment-cockpit').click();
      await expect(page.getByTestId('handoff-ticket').first()).toBeVisible();

      await page.getByTestId('portal-segment-admin').click();
      await expect(page.getByTestId('revenue-period-today')).toBeVisible();

      await page.getByTestId('portal-segment-client').click();
      await expect(page.getByTestId('client-apply-zero-hassle')).toBeVisible();
    });
  });
}
