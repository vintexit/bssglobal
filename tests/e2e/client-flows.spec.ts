import { test, expect } from '@playwright/test';

test.describe('client flows — visa search → wizard, flights → booking', () => {
  test.use({ viewport: { width: 430, height: 932 } });

  test('hero search: searching + selecting a destination opens visa details and the wizard', async ({ page }) => {
    const cases = [
      { keyword: 'France', iso: 'FR', name: 'France' },
      { keyword: 'UAE', iso: 'AE', name: 'United Arab Emirates' },
      { keyword: 'UK', iso: 'GB', name: 'United Kingdom' },
      { keyword: 'Poland', iso: 'PL', name: 'Poland' },
    ];

    for (const { keyword, iso, name } of cases) {
      await page.goto('/');

      // SEARCH path — the hero widget filters to exactly that country
      await page.getByTestId('visas-search').fill(keyword);
      const cards = page.getByTestId('country-card');
      await expect(cards).toHaveCount(1);
      await expect(cards.first()).toContainText(name);

      // SELECT path — the destination dropdown opens that country's visa details
      await page.getByTestId('destination-select').selectOption(iso);
      const drawer = page.getByTestId('visa-detail-drawer');
      await expect(drawer).toBeVisible();
      await expect(drawer).toContainText(name);

      // …and the details launch the application wizard
      await page.getByTestId('client-apply-zero-hassle').click();
      await expect(page.getByTestId('application-wizard')).toBeVisible();
      await page.getByTestId('dialog-close').click();
      await expect(page.getByTestId('application-wizard')).toBeHidden();
    }
  });

  test('hero search: Check Visa opens the first match for the typed keyword', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('visas-search').fill('UAE');
    await page.getByTestId('check-visa-btn').click();
    const drawer = page.getByTestId('visa-detail-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('United Arab Emirates');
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

    // Checkout handoff + removal
    await page.getByTestId('booking-continue').click();
    await expect(page.getByTestId('toast')).toContainText(/concierge/i);
    await page.getByTestId('booking-remove').click();
    await expect(booking).toBeHidden();
  });
});
