/* Screenshot review tool — captures each portal for visual QA. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/tmp/chromium',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1.5 });
  const base = process.env.SHOT_BASE || 'http://localhost:5174';
  const out = process.env.SHOT_DIR || '.shots';
  const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
  const settle = (ms = 900) => page.waitForTimeout(ms);

  await page.goto(base + '/');
  await settle(1600);
  await shot('01-client-home');

  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="scroll-viewport"]');
    if (el) el.scrollBy(0, 700);
  });
  await settle(500);
  await shot('02-client-cards');

  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="scroll-viewport"]');
    if (el) el.scrollBy(0, 900);
  });
  await settle(500);
  await shot('03-client-cards-deep');

  await page.goto(base + '/admin');
  await settle(900);
  await shot('04-admin-light');

  await page.getByTestId('theme-toggle').click();
  await settle(600);
  await shot('05-admin-dark');

  await page.goto(base + '/cockpit');
  await settle(900);
  await shot('06-cockpit-light');

  await page.getByTestId('theme-toggle').click();
  await settle(600);
  await shot('07-cockpit-dark');

  // true close-up of the bottom capsule + water-drop lens
  await page.screenshot({
    path: `${out}/08-nav-closeup.png`,
    clip: { x: 0, y: 932 - 130, width: 430, height: 130 },
  });

  // close-up of the Atlys-style destination cards
  await page.goto(base + '/');
  await settle(1200);
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="scroll-viewport"]');
    if (el) el.scrollBy(0, 620);
  });
  await settle(600);
  await page.screenshot({
    path: `${out}/09-cards-closeup.png`,
    clip: { x: 0, y: 56, width: 430, height: 500 },
  });

  await browser.close();
  console.log('shots done');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
