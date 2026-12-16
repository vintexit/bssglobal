/**
 * Fixture data for the agency operational engines (Modules B–C).
 * ALL records are clearly demo/seed content — swap points documented
 * per module (ERP, WhatsApp Business API, government portals).
 */

import type {
  AuditLogEntry,
  B2BEmployer,
  InboxThread,
  InstallmentPlan,
  OfficeFileCase,
  RenewalRadarItem,
} from '@/types/ecosystem';

const iso = (daysFromNow: number) => new Date(Date.now() + daysFromNow * 24 * 3600 * 1000).toISOString();

export const FIXTURE_EMPLOYERS: readonly B2BEmployer[] = [
  { id: 'emp-001', name: 'Al-Furat Contracting LLC', country: 'United Arab Emirates', sector: 'Construction', quotaTotal: 120, quotaUsed: 87, demandLetter: 'received', batches: 4, commissionBalanceUsd: 18400, status: 'active' },
  { id: 'emp-002', name: 'GreenHarvest Agro Sp. z o.o.', country: 'Poland', sector: 'Agriculture', quotaTotal: 80, quotaUsed: 62, demandLetter: 'received', batches: 3, commissionBalanceUsd: 9200, status: 'active' },
  { id: 'emp-003', name: 'Sakura Care Services K.K.', country: 'Japan', sector: 'Healthcare', quotaTotal: 45, quotaUsed: 18, demandLetter: 'pending', batches: 1, commissionBalanceUsd: 0, status: 'active' },
  { id: 'emp-004', name: 'Marina Logistics Sdn Bhd', country: 'Malaysia', sector: 'Logistics', quotaTotal: 60, quotaUsed: 60, demandLetter: 'expired', batches: 2, commissionBalanceUsd: -1450, status: 'paused' },
  { id: 'emp-005', name: 'Baltic Build AS', country: 'Lithuania', sector: 'Construction', quotaTotal: 35, quotaUsed: 9, demandLetter: 'received', batches: 1, commissionBalanceUsd: 3100, status: 'active' },
];

export const FIXTURE_FILE_CASES: readonly OfficeFileCase[] = [
  { id: 'case-001', applicationId: 'BSS-90421', clientName: 'Nusrat Jahan', clientPhone: '+8801712345678', stage: 'filed', assignedOfficerUserId: 'usr-002', slaDueAt: iso(2), updatedAt: iso(-1) },
  { id: 'case-002', applicationId: 'BSS-90422', clientName: 'Kamal Hossain', clientPhone: '+8801812345678', stage: 'form_filled', assignedOfficerUserId: 'usr-003', slaDueAt: iso(1), updatedAt: iso(-2) },
  { id: 'case-003', applicationId: 'BSS-90423', clientName: 'Tariqul Islam', clientPhone: '+8801912345678', stage: 'docs_uploaded', assignedOfficerUserId: 'usr-004', slaDueAt: iso(4), updatedAt: iso(0) },
  { id: 'case-004', applicationId: 'BSS-90420', clientName: 'Sadia Islam', clientPhone: '+8801612345678', stage: 'delivered', assignedOfficerUserId: 'usr-002', slaDueAt: iso(-3), updatedAt: iso(-3) },
  { id: 'case-005', applicationId: 'BSS-90419', clientName: 'Rakib Chowdhury', clientPhone: '+8801512345678', stage: 'fraud_screened', assignedOfficerUserId: 'usr-005', slaDueAt: iso(0.5), updatedAt: iso(-1) },
];

export const FIXTURE_INSTALLMENTS: readonly InstallmentPlan[] = [
  {
    id: 'inst-001',
    applicationId: 'BSS-90421',
    clientName: 'Nusrat Jahan',
    totalUsd: 1485.8,
    schedule: [
      { pct: 30, dueAt: iso(-6), paidAt: iso(-6) },
      { pct: 40, dueAt: iso(2), paidAt: null },
      { pct: 30, dueAt: iso(9), paidAt: null },
    ],
    remindersSent: 0,
  },
  {
    id: 'inst-002',
    applicationId: 'BSS-90422',
    clientName: 'Kamal Hossain',
    totalUsd: 447,
    schedule: [
      { pct: 30, dueAt: iso(-2), paidAt: iso(-2) },
      { pct: 40, dueAt: iso(-1), paidAt: null },
      { pct: 30, dueAt: iso(5), paidAt: null },
    ],
    remindersSent: 1,
  },
];

export const FIXTURE_RENEWALS: readonly RenewalRadarItem[] = [
  { id: 'ren-001', clientName: 'Nusrat Jahan', kind: 'passport', iso2: 'BD', expiresAt: iso(120) },
  { id: 'ren-002', clientName: 'Kamal Hossain', kind: 'visa', iso2: 'PL', expiresAt: iso(24) },
  { id: 'ren-003', clientName: 'Tariqul Islam', kind: 'passport', iso2: 'BD', expiresAt: iso(170) },
  { id: 'ren-004', clientName: 'Sadia Islam', kind: 'visa', iso2: 'AE', expiresAt: iso(28) },
];

export const FIXTURE_INBOX: readonly InboxThread[] = [
  {
    id: 'thr-001',
    clientName: 'Nusrat Jahan',
    clientPhone: '+8801712345678',
    channel: 'whatsapp',
    unread: 2,
    messages: [
      { id: 'msg-001', direction: 'in', from: 'Nusrat Jahan', text: 'Hi, I have uploaded my passport scan.', at: iso(-1), attachmentKind: 'passport', syncedToVault: false },
      { id: 'msg-002', direction: 'out', from: 'BSS Global', text: 'Thank you! Our AI is screening it now.', at: iso(-0.9), attachmentKind: null, syncedToVault: false },
      { id: 'msg-003', direction: 'in', from: 'Nusrat Jahan', text: 'Also attaching this month bank statement.', at: iso(-0.8), attachmentKind: 'bank_statement', syncedToVault: false },
    ],
  },
  {
    id: 'thr-002',
    clientName: 'Kamal Hossain',
    clientPhone: '+8801812345678',
    channel: 'whatsapp',
    unread: 1,
    messages: [
      { id: 'msg-004', direction: 'in', from: 'Kamal Hossain', text: 'My previous refusal letter is attached.', at: iso(-2), attachmentKind: 'refusal_letter', syncedToVault: true },
    ],
  },
];

export const FIXTURE_AUDIT: readonly AuditLogEntry[] = [
  { id: 'aud-001', at: iso(-2), actorLabel: 'Super Admin', action: 'permissions.update', detail: 'Granted warm_transfer to Nadia Rahman' },
  { id: 'aud-002', at: iso(-1), actorLabel: 'System', action: 'vault.screen', detail: 'AI fraud screening completed for BSS-90421 (0 blockers)' },
];
