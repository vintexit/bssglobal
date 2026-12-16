import { describe, expect, it } from 'vitest';
import { createEcosystem } from '@/services/apiGateway';
import type { FileStage, VaultDocKind } from '@/types/ecosystem';

const upload = (gateway: ReturnType<typeof createEcosystem>, kind: VaultDocKind, fileName: string, fileSize = 420_000) =>
  gateway.uploadVaultDocument(
    kind,
    { fileName, fileSize, fileType: 'application/pdf' },
    { applicantName: 'Nusrat Jahan', passportExpiry: '2031-06-01', dateOfBirth: '1992-04-14' },
  );

describe('apiGateway — Module A vault + screening sync', () => {
  it('stores flagged vault documents and appends an audit entry', () => {
    const gateway = createEcosystem();
    const doc = upload(gateway, 'bank_statement', 'name-john-doe.pdf');
    expect(gateway.getState().vaultDocuments).toHaveLength(1);
    expect(doc.screening.flags.some((f) => f.code === 'name_mismatch')).toBe(true);
    expect(gateway.getState().auditLog.some((a) => a.action === 'vault.screen')).toBe(true);
  });

  it('records refusal analyses with the statutory clause', () => {
    const gateway = createEcosystem();
    const analysis = gateway.runRefusalAnalysis('US', 'Kamal Hossain');
    expect(analysis.clause).toContain('214(b)');
    expect(gateway.getState().refusalAnalyses).toHaveLength(1);
  });
});

describe('apiGateway — Module B e-Visa bot session lifecycle', () => {
  it('runs launch → advance → officer approve → PDF delivery', () => {
    const gateway = createEcosystem();
    const session = gateway.launchEVisaSession('AE', 'Tariqul Islam', 'BSS-90423');
    expect(session.status).toBe('running');
    for (let i = 0; i < 6; i += 1) gateway.advanceEVisaSession(session.id);
    expect(gateway.getState().evisaSessions[0]?.status).toBe('awaiting_approval');
    gateway.approveEVisaSession(session.id);
    expect(gateway.getState().evisaSessions[0]?.status).toBe('polling');
    gateway.pollEVisaStatus(session.id);
    const done = gateway.getState().evisaSessions[0];
    expect(done?.status).toBe('delivered');
    expect(gateway.getState().fulfillmentAssets.some((a) => a.kind === 'evisa_pdf')).toBe(true);
  });
});

describe('apiGateway — Module C B2B ledger, files, installments, inbox', () => {
  it('assigns employer batches and settles commission', () => {
    const gateway = createEcosystem();
    const emp = gateway.getState().employers[0]!;
    gateway.assignEmployerBatch(emp.id, 5);
    gateway.settleEmployerPayment(emp.id, 1000);
    const updated = gateway.getState().employers.find((e) => e.id === emp.id)!;
    expect(updated.batches).toBe(emp.batches + 1);
    expect(updated.commissionBalanceUsd).toBe(emp.commissionBalanceUsd - 1000);
  });

  it('advances file stages and logs every transition', () => {
    const gateway = createEcosystem();
    const fileCase = gateway.getState().fileCases[0]!;
    gateway.advanceFileStage(fileCase.id, 'delivered' as FileStage);
    expect(gateway.getState().fileCases.find((c) => c.id === fileCase.id)?.stage).toBe('delivered');
    expect(gateway.getState().auditLog.some((a) => a.action === 'file.stage')).toBe(true);
  });

  it('sends TANIA reminders and settles milestone installments', () => {
    const gateway = createEcosystem();
    const plan = gateway.getState().installments[0]!;
    gateway.sendTaniaReminder(plan.id);
    gateway.payInstallment(plan.id, 1);
    const updated = gateway.getState().installments.find((p) => p.id === plan.id)!;
    expect(updated.remindersSent).toBe(plan.remindersSent + 1);
    expect(updated.schedule[1]?.paidAt).not.toBeNull();
  });

  it('syncs WhatsApp attachments into the vault with screening flags', () => {
    const gateway = createEcosystem();
    const doc = gateway.syncInboxMessageToVault('thr-001', 'msg-001');
    expect(doc).not.toBeNull();
    expect(doc?.kind).toBe('passport');
    const thread = gateway.getState().inboxThreads.find((t) => t.id === 'thr-001')!;
    expect(thread.unread).toBe(0);
    expect(thread.messages.find((m) => m.id === 'msg-001')?.syncedToVault).toBe(true);
  });

  it('masks client phones for non-super-admin roles only', () => {
    const gateway = createEcosystem();
    expect(gateway.phoneForActiveRole('+8801712345678')).toBe('+8801712345678'); // super_admin
    gateway.switchRole('visa_consultant');
    expect(gateway.phoneForActiveRole('+8801712345678')).toBe('+88017****78');
    gateway.switchRole('super_admin');
    expect(gateway.phoneForActiveRole('+8801712345678')).toBe('+8801712345678');
  });
});
