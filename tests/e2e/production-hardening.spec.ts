import { expect, test } from '@playwright/test';

/**
 * Zero-defect production hardening — multi-viewport acceptance suite.
 *
 * Runs on BOTH mobile (360px, 430px) and desktop (1280×800, 1440×900):
 *  1. desktop grid height reasonable + cards ≤ 420px + real multi-column rows
 *  2. Check Visa validation: empty submit shows inline error and STAYS put
 *  3. scroll position resets to 0 on every tab switch
 *  4. Ask Sara never overlaps any [data-primary-cta]
 *  5. footer links open the legal modals + 24/7 Support badge opens cleanly
 *  6. Hotel Reserve drawer totals match nights × rate × rooms; gate when logged out
 *  7. wizard vault document labels never truncate (they wrap)
 *  8. BD passport + /visa/france: type + bank-duration consistency (15 days, 3 months)
 *  9. every <img> carries a non-empty alt
 * 10. internal portals sit behind the staff gate in production, open in demo mode
 */

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 430, height: 932 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

async function boxesOverlap(a: { x: number; y: number; width: number; height: number } | null, b: { x: number; y: number; width: number; height: number } | null): Promise<boolean> {
  if (!a || !b) return false;
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

for (const viewport of VIEWPORTS) {
  test.describe(`hardening @ ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('responsive directory grid: real rows, compact cards, paginated', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('nav-item-visas').click();
      await expect(page.getByTestId('country-card').first()).toBeVisible();

      const cardBoxes = await page.getByTestId('country-card').evaluateAll((cards) =>
        cards.slice(0, 8).map((card) => {
          const r = card.getBoundingClientRect();
          return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
        }),
      );

      for (const box of cardBoxes) {
        expect(box.height).toBeLessThanOrEqual(420);
        expect(box.height).toBeGreaterThanOrEqual(180);
      }

      if (viewport.width >= 1280) {
        // Multi-column desktop grid: at least 3 cards sit in the first row.
        const firstRow = cardBoxes.filter((b) => Math.abs(b.y - cardBoxes[0].y) <= 4);
        expect(firstRow.length).toBeGreaterThanOrEqual(3);
      }

      // Browsing shows the featured list (src/data/featuredCountries.ts); one
      // toggle opens every destination, and that full list stays paginated so
      // the page height stays reasonable.
      await expect(page.getByTestId('toggle-all-destinations')).toBeVisible();
      await page.getByTestId('toggle-all-destinations').click();
      await expect(page.getByTestId('load-more-destinations')).toBeVisible();
    });

    test('Check Visa validation: empty submit shows inline error and stays', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('nav-item-visas').click();
      await page.getByTestId('check-visa-btn').click();
      await expect(page.getByTestId('check-visa-error')).toBeVisible();
      await expect(page).toHaveURL('/');
    });

    test('hero Destination dropdown + Check Visa: selection sticks, then navigates', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('nav-item-visas').click();

      // Controlled select: value must survive re-renders (no frozen value="")
      const select = page.getByTestId('destination-select');
      await select.selectOption('FR');
      await expect(select).toHaveValue('FR');
      await expect(page).toHaveURL('/');
      // selecting clears any stale inline error
      await page.getByTestId('check-visa-btn').click();
      await expect(page).toHaveURL(/\/visa\/france$/);
      await expect(page.getByTestId('country-visa-page')).toBeVisible();

      // second pass from a fresh directory visit
      await page.goto('/');
      await page.getByTestId('nav-item-visas').click();
      await select.selectOption('AE');
      await expect(select).toHaveValue('AE');
      await page.getByTestId('check-visa-btn').click();
      await expect(page).toHaveURL(/\/visa\/united-arab-emirates$/);
    });

    test('tab switch always resets the scroll position to 0', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('nav-item-visas').click();
      await expect(page.getByTestId('country-card').first()).toBeVisible();

      const scroller = page.getByTestId('scroll-viewport');
      await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      const scrolled = await scroller.evaluate((el) => el.scrollTop);
      expect(scrolled).toBeGreaterThan(0);

      await page.getByTestId('nav-item-travel').click();
      await expect(page.getByTestId('flight-search')).toBeVisible();
      await expect
        .poll(() => scroller.evaluate((el) => el.scrollTop))
        .toBe(0);
    });

    test('Ask Sara hides over primary CTAs — zero overlap', async ({ page }) => {
      await page.goto('/');
      const fab = page.getByTestId('concierge-fab');
      const wizard = page.getByTestId('client-open-wizard');
      await wizard.scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      if (await fab.isVisible().catch(() => false)) {
        expect(await boxesOverlap(await fab.boundingBox(), await wizard.boundingBox())).toBe(false);
      }

      // Country page apply CTA
      await page.getByTestId('nav-item-visas').click();
      await page.getByTestId('visas-search').fill('france');
      await page.getByTestId('country-card').first().click();
      await expect(page.getByTestId('visa-apply-cta')).toBeVisible();
      await page.getByTestId('visa-apply-cta').scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      if (await fab.isVisible().catch(() => false)) {
        expect(await boxesOverlap(await fab.boundingBox(), await page.getByTestId('visa-apply-cta').boundingBox())).toBe(false);
      }
    });

    test('footer legal modals open and the 24/7 support badge works', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('site-footer').scrollIntoViewIfNeeded();

      await page.getByTestId('footer-terms').click();
      await expect(page.getByTestId('legal-modal-terms')).toBeVisible();
      await page.getByTestId('dialog-close').click();
      await page.getByTestId('footer-privacy').click();
      await expect(page.getByTestId('legal-modal-privacy')).toBeVisible();
      await page.getByTestId('dialog-close').click();

      if (viewport.width >= 380) {
        await expect(page.getByTestId('support-badge-btn')).toBeVisible();
        await page.getByTestId('support-badge-btn').click();
        await expect(page.getByTestId('concierge-drawer')).toBeVisible();
        await page.getByTestId('dialog-close').click();
      }
    });

    test('hotel Reserve drawer totals match nights × rate × rooms', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('nav-item-travel').click();
      await page.getByTestId('hotel-reserve-htl-001').click();
      await expect(page.getByTestId('reserve-drawer')).toBeVisible();

      await page.getByTestId('reserve-checkin').fill('2027-03-10');
      await page.getByTestId('reserve-checkout').fill('2027-03-14'); // 4 nights
      await page.getByTestId('reserve-rooms').fill('2');
      // 4 nights × $82/night × 2 rooms = $656
      await expect(page.getByTestId('reserve-total')).toContainText('$656');

      // Logged-out booking is auth-gated
      await page.getByTestId('reserve-confirm').click();
      await expect(page.getByTestId('auth-modal')).toBeVisible();
    });

    test('wizard vault document labels wrap — zero truncation', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('client-open-wizard').click();
      await expect(page.getByTestId('document-vault-panel')).toBeVisible();
      const truncated = await page.getByTestId('document-vault-panel').locator('p, span, label, div').evaluateAll((els) =>
        els
          .filter((el) => el.children.length === 0 && (el.textContent ?? '').trim().length > 12)
          .filter((el) => {
            const style = window.getComputedStyle(el);
            const ellipsized = style.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1;
            const clipped = el.scrollWidth > el.clientWidth + 1 && style.overflow !== 'visible';
            return ellipsized || clipped;
          })
          .map((el) => (el.textContent ?? '').trim()),
      );
      expect(truncated).toEqual([]);
    });

    test('BD passport + /visa/france: sticker type, 15 days, 3-month bank statement', async ({ page }) => {
      await page.goto('/visa/france');
      await expect(page.getByTestId('country-visa-page')).toBeVisible();

      // Passport-aware type — never e-Visa/ETA for BD passports in France
      await expect(page.getByText(/Schengen Sticker Visa/).first()).toBeVisible();
      await expect(page.getByTestId('visa-category-tab-e_visa')).toHaveCount(0);

      // Adjusted processing floor shows as days — hero copy consistent
      await expect(page.getByTestId('visa-hero')).toContainText('15 days processing');

      // Bank statement duration consistent between page and wizard vault
      await expect(page.getByTestId('visa-docs-list')).toContainText('3 months');
      await page.getByTestId('visa-apply-cta').click();
      await expect(page.getByTestId('document-vault-panel')).toBeVisible();
      await expect(page.getByTestId('document-vault-panel')).toContainText('Bank Statement (last 3 months)');
    });

    test('every image carries a non-empty alt across surfaces', async ({ page }) => {
      for (const url of ['/', '/visa/france']) {
        await page.goto(url);
        await page.waitForTimeout(250);
        const missing = await page.locator('img').evaluateAll((imgs) =>
          imgs.filter((img) => !(img.getAttribute('alt') ?? '').trim()).map((img) => img.getAttribute('src') ?? '?'),
        );
        expect(missing).toEqual([]);
      }
      await page.goto('/');
      await page.getByTestId('nav-item-travel').click();
      await page.waitForTimeout(250);
      const missing = await page.locator('img').evaluateAll((imgs) =>
        imgs.filter((img) => !(img.getAttribute('alt') ?? '').trim()).map((img) => img.getAttribute('src') ?? '?'),
      );
      expect(missing).toEqual([]);
    });

    test('staff gate: internal portals locked in production, open with ?demo=true', async ({ page }) => {
      // Production default — the gate holds
      await page.goto('/admin');
      await expect(page.getByTestId('staff-login-gate')).toBeVisible();
      await expect(page.getByTestId('revenue-period-today')).toHaveCount(0);
      await page.goto('/cockpit');
      await expect(page.getByTestId('staff-login-gate')).toBeVisible();
      await expect(page.getByTestId('cockpit-ops-board')).toHaveCount(0);

      // Demo mode — instant access + role switcher
      await page.goto('/admin?demo=true');
      await expect(page.getByTestId('revenue-period-today')).toBeVisible();
      await expect(page.getByTestId('role-switcher')).toBeVisible();
    });
  });
}
