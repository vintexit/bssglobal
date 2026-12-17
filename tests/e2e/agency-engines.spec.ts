import { test, expect } from '@playwright/test';

/**
 * Agency operational engines (Modules A–C) — real file uploads via
 * setInputFiles, AI screening flags, refusal rescue, embassy pack,
 * the e-Visa bot console, B2B/files boards with phone masking and the
 * WhatsApp inbox drawer. Runs at 360px and 430px widths.
 */

const PASSPORT_PDF = {
  name: 'passport.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.alloc(420_000, 1),
};
const MISMATCH_STATEMENT = {
  name: 'name-john-doe.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.alloc(480_001, 2),
};

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 430, height: 932 },
];

async function demoLogin(page: import('@playwright/test').Page) {
  await page.goto('/?demo=true');
  await page.getByTestId('auth-open-btn').click();
  await expect(page.getByTestId('auth-modal')).toBeVisible();
  await page.getByTestId('demo-login-btn').click();
  await expect(page.getByTestId('account-pill')).toContainText('Demo');
}

for (const viewport of VIEWPORTS) {
  test.describe(`agency engines @ ${viewport.width}px`, () => {
    test.use({ viewport });

    test('client document vault: real uploads + AI fraud screening + approval score', async ({ page }) => {
      await demoLogin(page);
      await page.getByTestId('nav-item-documents').click();
      await expect(page.getByTestId('client-documents')).toBeVisible();
      await expect(page.getByTestId('document-vault-panel')).toBeVisible();

      // Real multi-file uploads (drag-drop zone also accepts the picker)
      await page.getByTestId('vault-input-passport').setInputFiles(PASSPORT_PDF);
      await expect(page.getByTestId('vault-status-passport')).toContainText(/Passed/);

      await page.getByTestId('vault-input-bank_statement').setInputFiles(MISMATCH_STATEMENT);
      await expect(page.getByTestId('vault-status-bank_statement')).toContainText(/Passed/);
      await expect(page.getByTestId('vault-flag-name_mismatch')).toContainText(/Anomaly Alert: Bank statement name mismatch/);

      // Unsupported file → Re-upload Required notice
      await page.getByTestId('vault-input-photo').setInputFiles({ name: 'photo.gif', mimeType: 'image/gif', buffer: Buffer.alloc(3000, 4) });
      await expect(page.getByTestId('vault-notice')).toContainText(/Re-upload Required/);

      // Pre-submission approval probability, 0–99%
      await expect(page.getByTestId('approval-score-value')).toContainText(/%$/);
      await expect(page.getByTestId('approval-score-band')).toContainText(/High Approval Chance|Moderate|Risk/);
    });

    test('refusal rescue diagnoses the statutory clause + embassy pack previews', async ({ page }) => {
      await demoLogin(page);
      await page.getByTestId('nav-item-documents').click();
      await expect(page.getByTestId('refusal-rescue')).toBeVisible();

      await page.getByTestId('refusal-country').selectOption('US');
      await page.getByTestId('refusal-analyze').click();
      await expect(page.getByTestId('refusal-clause')).toContainText(/214\(b\)/);
      await expect(page.getByTestId('refusal-rebuttal')).toBeVisible();
      expect(await page.getByTestId('refusal-check-item').count()).toBeGreaterThanOrEqual(4);

      await page.getByTestId('refusal-country').selectOption('FR');
      await page.getByTestId('refusal-analyze').click();
      await expect(page.getByTestId('refusal-clause')).toContainText(/Art\. 32\(1\)\(a\)/);

      await page.getByTestId('embassy-pack-toggle').click();
      await expect(page.getByTestId('embassy-pack')).toContainText(/Full name \(as in passport\)/);
      await expect(page.getByTestId('embassy-pack')).toContainText(/Cover letter/);
    });

    test('application wizard embeds the vault with real upload + OCR scan reads it', async ({ page }) => {
      await page.goto('/');
      await page.getByTestId('client-open-wizard').click();
      await expect(page.getByTestId('application-wizard')).toBeVisible();
      await expect(page.getByTestId('document-vault-panel')).toBeVisible();

      await page.getByTestId('vault-input-passport').setInputFiles({
        name: 'name-nusrat-jahan.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.alloc(380_000, 5),
      });
      await expect(page.getByTestId('vault-status-passport')).toBeVisible();

      // OCR scan derives the applicant name from the uploaded passport file
      await page.getByTestId('wizard-ocr-scan').click();
      await expect(page.getByTestId('applicant-fullName')).toHaveValue(/nusrat jahan/i);
      await page.getByTestId('dialog-close').click();
    });

    test('eVisa bot console: launch → pause at payment → officer approve → PDF delivery', async ({ page }) => {
      await page.goto('/cockpit?demo=true');
      await page.getByTestId('nav-item-evisa').click();
      await expect(page.getByTestId('evisa-bot-tab')).toBeVisible();

      await page.getByTestId('evisa-applicant').fill('Tariqul Islam');
      await page.getByTestId('evisa-launch').click();
      await expect(page.getByTestId('evisa-log')).toContainText(/Session launched/);
      await expect(page.getByTestId('evisa-status')).toContainText(/awaiting approval/, { timeout: 20_000 });

      await page.getByTestId('evisa-approve').click();
      await expect(page.getByTestId('evisa-delivered')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('evisa-log')).toContainText(/e-Visa PDF delivered/);
    });
  });
}

test.describe('agency boards — B2B, files, masking, installments, inbox', () => {
  test.use({ viewport: { width: 430, height: 932 } });

  test('admin B2B ledger + file lifecycle board + phone masking + TANIA reminders', async ({ page }) => {
    await page.goto('/admin?demo=true');

    // B2B employer ledger
    await page.getByTestId('nav-item-b2b').click();
    await expect(page.getByTestId('employer-emp-001')).toBeVisible();
    await expect(page.getByTestId('employer-quota-emp-001')).toContainText('87/120');
    await page.getByTestId('employer-batch-emp-001').click();
    await expect(page.getByTestId('employer-quota-emp-001')).toContainText('92/120');

    // File lifecycle board with SLA + officer + masking policy
    await page.getByTestId('nav-item-files').click();
    await expect(page.getByTestId('file-case-case-001')).toBeVisible();
    await expect(page.getByTestId('file-phone-case-001')).toContainText('+8801712345678'); // super admin sees full

    await page.getByTestId('role-switcher').click();
    await page.getByTestId('role-option-visa_consultant').click();
    await expect(page.getByTestId('file-phone-case-001')).toContainText(/\*\*\*\*/);
    await page.getByTestId('role-switcher').click();
    await page.getByTestId('role-option-super_admin').click();
    await expect(page.getByTestId('file-phone-case-001')).toContainText('+8801712345678');

    // Stage transitions
    await page.getByTestId('file-advance-case-003').selectOption('filed');
    await expect(page.getByTestId('file-stage-case-003-filed')).toHaveClass(/amber|emerald|indigo|violet|sky/);

    // 30/40/30 installments + TANIA voice reminder
    await expect(page.getByTestId('installment-inst-001')).toBeVisible();
    await page.getByTestId('tania-reminder-inst-001').click();
    await expect(page.getByTestId('installment-inst-001')).toContainText('TANIA reminder (1)');
    await page.getByTestId('installment-pay-inst-001-1').click();
    await expect(page.getByTestId('installment-pay-inst-001-1')).toContainText(/Paid/);

    // Renewal radar + audit trail
    await expect(page.getByTestId('renewal-ren-002')).toContainText(/expires in/);
    await expect(page.getByTestId('audit-trail')).toContainText(/installment\.reminder|file\.stage/);
  });

  test('WhatsApp inbox drawer syncs attachments into the vault + screening', async ({ page }) => {
    await page.goto('/cockpit?demo=true');
    await page.getByTestId('cockpit-inbox-btn').click();
    await expect(page.getByTestId('inbox-drawer')).toBeVisible();
    await page.getByTestId('inbox-thread-thr-001').click();
    await expect(page.getByTestId('inbox-msg-msg-001')).toContainText(/passport scan/);
    await page.getByTestId('inbox-sync-msg-001').click();
    await expect(page.getByTestId('inbox-sync-msg-001')).toContainText(/Synced/);
    await page.getByTestId('inbox-close').click();
    await expect(page.getByTestId('inbox-drawer')).toBeHidden();

    // Ops board on the Office Desk tab shows the full lifecycle
    await page.getByTestId('nav-item-desk').click();
    await expect(page.getByTestId('cockpit-ops-board')).toBeVisible();
    await expect(page.getByTestId('file-case-case-002')).toBeVisible();
    await expect(page.getByTestId('employer-emp-003')).toBeVisible();
    // The synced WhatsApp attachment now previews in the shared document vault
    await expect(page.getByTestId('vault-docs-panel')).toContainText(/whatsapp/i);
  });
});
