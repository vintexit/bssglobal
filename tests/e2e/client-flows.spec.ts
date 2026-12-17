import { test, expect } from '@playwright/test';

test.describe('client flows — country pages, flights booking, auth & account', () => {
  test.use({ viewport: { width: 430, height: 932 } });

  test('hero search + country cards route to full /visa/:slug pages and launch the wizard', async ({ page }) => {
    const cases = [
      { keyword: 'France', slug: 'france', name: 'France' },
      { keyword: 'UAE', slug: 'united-arab-emirates', name: 'United Arab Emirates' },
      { keyword: 'UK', slug: 'united-kingdom', name: 'United Kingdom' },
      { keyword: 'Poland', slug: 'poland', name: 'Poland' },
    ];

    for (const { keyword, slug, name } of cases) {
      await page.goto('/');
      await page.getByTestId('visas-search').fill(keyword);
      const cards = page.getByTestId('country-card');
      await expect(cards).toHaveCount(1);
      await expect(cards.first()).toContainText(name);

      // Clicking the card navigates to the dedicated country page
      await cards.first().click();
      await expect(page).toHaveURL(new RegExp(`/visa/${slug}$`));
      await expect(page.getByTestId('country-visa-page')).toBeVisible();
      await expect(page.getByTestId('visa-hero')).toContainText(name);
      await expect(page.getByTestId('visa-hero')).toContainText(/Get Visa by/);
      await expect(page.getByTestId('visa-hero')).toContainText(/% approval/);
      await expect(page.getByTestId('visa-fee-breakdown')).toContainText(/government/i);
      await expect(page.getByTestId('visa-fee-breakdown')).toContainText(/concierge/i);
      await expect(page.getByTestId('visa-timeline')).toBeVisible();
      await expect(page.getByTestId('visa-docs-list')).toBeVisible();
      await expect(page.getByTestId('visa-faq')).toContainText(name);

      // Interactive category tabs keep the page live. Passport-aware accuracy:
      // tabs only render for visa types the destination actually offers this passport.
      const tabButtons = page.locator('[data-testid^="visa-category-tab-"]');
      const tabCount = await tabButtons.count();
      expect(tabCount).toBeGreaterThan(0);
      for (let i = 0; i < tabCount; i += 1) {
        await tabButtons.nth(i).click();
        await expect(page.getByTestId('country-visa-page')).toBeVisible();
      }
      // BD passports never see e-Visa/ETA for the Schengen/UK sticker-case list.
      if (['france', 'united-kingdom', 'poland'].includes(slug)) {
        await expect(page.getByTestId('visa-category-tab-e_visa')).toHaveCount(0);
      }

      // CTA launches the application wizard pre-filled for this country
      await page.getByTestId('visa-apply-cta').click();
      await expect(page.getByTestId('application-wizard')).toBeVisible();
      await expect(page.getByTestId('application-wizard')).toContainText(name);
      await page.getByTestId('dialog-close').click();
      await expect(page.getByTestId('application-wizard')).toBeHidden();

      // Back returns to the directory
      await page.getByTestId('visa-back').click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByTestId('country-card').first()).toBeVisible();
    }
  });

  test('destination dropdown and Check Visa open the full country page', async ({ page }) => {
    await page.goto('/');
    // Selecting is a controlled-state change (never auto-navigates):
    // the value must stick for automation + users, then Check Visa navigates.
    await page.getByTestId('destination-select').selectOption('FR');
    await expect(page.getByTestId('destination-select')).toHaveValue('FR');
    await expect(page).toHaveURL('/');
    await page.getByTestId('check-visa-btn').click();
    await expect(page).toHaveURL(/\/visa\/france$/);
    await expect(page.getByTestId('country-visa-page')).toBeVisible();

    await page.goto('/');
    await page.getByTestId('visas-search').fill('UAE');
    await page.getByTestId('check-visa-btn').click();
    await expect(page).toHaveURL(/\/visa\/united-arab-emirates$/);
    await expect(page.getByTestId('country-visa-page')).toBeVisible();
  });

  test('flights: From/To city select → search → Select Flight lands in booking checkout', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('nav-item-travel').click();

    // Select From / To cities
    await page.getByTestId('flight-origin').selectOption('DAC');
    await page.getByTestId('flight-destination').selectOption('AE');

    // Search flights
    await page.getByTestId('flight-search').click();
    const cards = page.getByTestId('flight-card');
    await expect(cards.first()).toBeVisible();
    await expect(cards.first()).toContainText('Dubai');

    // The From filter really filters (Chittagong has no inventory)
    await page.getByTestId('flight-origin').selectOption('CGP');
    await expect(page.getByText(/No flights match/)).toBeVisible();
    await page.getByTestId('flight-origin').selectOption('DAC');
    await expect(cards.first()).toBeVisible();

    // Select Flight → the booking/checkout state holds it
    await cards.first().getByTestId('select-flight').click();
    const booking = page.getByTestId('booking-checkout');
    await expect(booking).toBeVisible();
    await expect(booking).toContainText('EK585');
    await expect(booking).toContainText('DAC → Dubai');
    await expect(booking).toContainText('$412');
    await expect(cards.first().getByTestId('select-flight')).toContainText('Selected');

    // A guest cannot check out — the auth modal opens instead
    await page.getByTestId('booking-continue').click();
    await expect(page.getByTestId('auth-modal')).toBeVisible();
    await page.getByTestId('dialog-close').click();

    // Removal works for guests
    await page.getByTestId('booking-remove').click();
    await expect(booking).toBeHidden();
  });

  test('sign up, sign in, demo login — account pill and gated personal tabs', async ({ page }) => {
    await page.goto('/?demo=true');

    // Guest gate: personal history prompts login, browsing stays free
    await page.getByTestId('nav-item-trips').click();
    await expect(page.getByTestId('login-required-prompt')).toBeVisible();
    await page.getByTestId('nav-item-visas').click();
    await expect(page.getByTestId('country-card').first()).toBeVisible();

    // Create account
    await page.getByTestId('auth-open-btn').click();
    await page.getByTestId('auth-mode-signup').click();
    await page.getByTestId('signup-name').fill('Nusrat Jahan');
    await page.getByTestId('signup-email').fill('nusrat@example.com');
    await page.getByTestId('signup-phone').fill('+8801712345678');
    await page.getByTestId('signup-nationality').selectOption('BD');
    await page.getByTestId('signup-password').fill('secret123');
    await page.getByTestId('signup-submit').click();
    await expect(page.getByTestId('auth-modal')).toBeHidden();
    await expect(page.getByTestId('account-pill')).toContainText('Nusrat');

    // Session survives a reload
    await page.reload();
    await expect(page.getByTestId('account-pill')).toContainText('Nusrat');

    // Personal tabs open for the authenticated account
    await page.getByTestId('nav-item-trips').click();
    await expect(page.getByTestId('trip-id').first()).toBeVisible();
    await page.getByTestId('nav-item-office').click();
    await expect(page.getByTestId('office-consultant')).toBeVisible();

    // Sign out
    await page.getByTestId('account-pill').click();
    await page.getByTestId('sign-out-btn').click();
    await expect(page.getByTestId('auth-open-btn')).toBeVisible();

    // Sign back in with the saved credentials
    await page.getByTestId('auth-open-btn').click();
    await page.getByTestId('signin-identifier').fill('nusrat@example.com');
    await page.getByTestId('signin-password').fill('secret123');
    await page.getByTestId('signin-submit').click();
    await expect(page.getByTestId('auth-modal')).toBeHidden();
    await expect(page.getByTestId('account-pill')).toContainText('Nusrat');

    // One-Click Demo Login + wizard auto-fill from the saved profile
    await page.getByTestId('account-pill').click();
    await page.getByTestId('sign-out-btn').click();
    await page.getByTestId('auth-open-btn').click();
    await page.getByTestId('demo-login-btn').click();
    await expect(page.getByTestId('auth-modal')).toBeHidden();
    await expect(page.getByTestId('account-pill')).toContainText('Demo');
    await page.getByTestId('nav-item-visas').click();
    await page.getByTestId('client-open-wizard').click();
    await expect(page.getByTestId('applicant-fullName')).toHaveValue('Demo Traveler');
    await page.getByTestId('dialog-close').click();
  });
});
