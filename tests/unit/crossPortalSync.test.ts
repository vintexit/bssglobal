import { describe, expect, it } from 'vitest';
import { createEcosystem } from '@/services/apiGateway';

/**
 * Cross-Portal Live State Sync — the spec's headline acceptance rule:
 *   Portal 1 order → Portal 2 revenue  AND  Portal 3 follow-up
 *   Portal 1 office booking → Portal 3 appointment + brief ticket
 */

const DEMO_APPLICANT = {
  fullName: 'Demo Traveler',
  passportNumber: 'BD0000000',
  nationalityIso2: 'BD',
  dateOfBirth: '1992-04-14',
  passportExpiry: '2030-01-01',
};

function placeUaeDemoOrder() {
  const gateway = createEcosystem();
  const app = gateway.submitVisaOrder({
    clientName: 'Demo Traveler',
    applicant: DEMO_APPLICANT,
    targetIso2: 'AE',
    category: 'e_visa',
    zeroHassle: true,
    itineraryDays: 5,
    translatedDocCount: 2,
  });
  return { gateway, app };
}

describe('Portal 1 order → Portal 2 revenue', () => {
  it('instantly folds the order total into admin gross/net', () => {
    const { gateway } = placeUaeDemoOrder();
    // AE e-Visa $89 + service $49 + zero-hassle pack ($34+$39+$29+$35) + 2 translations $36 = $311
    const today = gateway.getRevenueSnapshot('today');
    expect(today.grossRevenueUsd).toBe(164800 + 311);
    expect(today.netProfitUsd).toBe(126400 + 311);
    // order revenue is inside this week & this month windows too
    expect(gateway.getRevenueSnapshot('week').grossRevenueUsd).toBe(712500 + 311);
    expect(gateway.getRevenueSnapshot('month').grossRevenueUsd).toBe(2140000 + 311);
  });

  it('records the application with milestones and auto-fulfillment assets', () => {
    const { gateway, app } = placeUaeDemoOrder();
    const state = gateway.getState();
    // 2 seeded in-flight trips + the new order
    expect(state.applications).toHaveLength(3);
    expect(app.status).toBe('docs_pending');
    expect(app.kind).toBe('visa');
    expect(app.targetCountryName).toBe('United Arab Emirates');
    expect(app.milestones.map((m) => m.label)).toEqual([
      'Docs Verified',
      'Travel Docs Issued',
      'Embassy/VFS Scheduled',
      'Visa Approved',
    ]);

    // Zero-Hassle: 5 standard assets + certified translation (2 docs ordered)
    const assets = state.fulfillmentAssets.filter((a) => a.applicationId === app.id);
    const kinds = assets.map((a) => a.kind).sort();
    expect(kinds).toEqual(
      [
        'certified_translation',
        'cover_letter',
        'flight_reservation',
        'hotel_voucher',
        'medical_insurance',
        'travel_itinerary',
      ].sort(),
    );
  });
});

describe('Portal 1 order → Portal 3 follow-up', () => {
  it('opens a department-routed handoff ticket for the new order', () => {
    const { gateway, app } = placeUaeDemoOrder();
    const ticket = gateway
      .getState()
      .handoffTickets.find((t) => t.applicationId === app.id);
    expect(ticket).toBeDefined();
    expect(ticket?.department).toBe('visa_ops'); // e_visa routes to visa ops
    expect(ticket?.status).toBe('open');
    expect(ticket?.summary).toContain(app.id);
  });

  it('routes work & employment orders to the B2B department', () => {
    const gateway = createEcosystem();
    const app = gateway.submitVisaOrder({
      clientName: 'Kamal Hossain',
      applicant: { ...DEMO_APPLICANT, fullName: 'Kamal Hossain' },
      targetIso2: 'PL',
      category: 'work_employment',
      zeroHassle: false,
    });
    const ticket = gateway
      .getState()
      .handoffTickets.find((t) => t.applicationId === app.id);
    expect(ticket?.department).toBe('work_permit_b2b');
  });

  it('work_permit_b2b role can see the new B2B ticket; visa_consultant cannot', () => {
    const gateway = createEcosystem();
    const app = gateway.submitVisaOrder({
      clientName: 'Kamal Hossain',
      applicant: { ...DEMO_APPLICANT, fullName: 'Kamal Hossain' },
      targetIso2: 'PL',
      category: 'work_employment',
      zeroHassle: false,
    });
    gateway.switchRole('work_permit_b2b');
    expect(
      gateway.getVisibleHandoffTickets().some((t) => t.applicationId === app.id),
    ).toBe(true);
    gateway.switchRole('visa_consultant');
    expect(
      gateway.getVisibleHandoffTickets().some((t) => t.applicationId === app.id),
    ).toBe(false);
  });
});

describe('Portal 1 office booking → Portal 3 appointment + QR pass', () => {
  it('office booking → Portal 3 appointment + QR pass feed My Trips counters', () => {
    const gateway = createEcosystem();
    const beforeApps = gateway.getState().applications.length;
    const beforePasses = gateway.getState().officeConsultations.length;

    const consultation = gateway.bookOfficeConsultation({
      clientName: 'Demo Traveler',
      consultantUserId: 'usr-004',
      slotStart: '2026-12-17T11:00:00+06:00',
      slotEnd: '2026-12-17T11:30:00+06:00',
      purpose: 'Zero-Hassle package consultation',
      brief: {
        budgetUsd: 2200,
        targetIso2: 'AE',
        verifiedDocs: ['Passport bio page'],
        phoneSummary: 'Wants a 6-day Dubai trip in February.',
      },
    });

    expect(consultation.qrPass.passCode).toMatch(/^BSS-QR\d{4}K$/);
    expect(gateway.getState().officeConsultations).toHaveLength(beforePasses + 1);
    expect(gateway.getState().applications).toHaveLength(beforeApps); // orders ≠ bookings

    // Portal 3 follow-up assigned to the consultant
    const followUp = gateway
      .getState()
      .handoffTickets.find((t) => t.assignedUserId === 'usr-004' && t.summary.includes('pre-meeting brief'));
    expect(followUp).toBeDefined();
    expect(followUp?.department).toBe('visa_ops');
    expect(followUp?.status).toBe('open');
  });
});

describe('Portal 3 handoff resolution with scope enforcement', () => {
  it('resolves an in-scope ticket, logs the note, and hands back to AI', () => {
    const gateway = createEcosystem();
    gateway.switchRole('work_permit_b2b');
    const resolved = gateway.resolveHandoffTicket('tkt-001', 'Contract verified — handing back to AI.');
    expect(resolved.status).toBe('handed_back');
    expect(resolved.notes).toContain('Contract verified — handing back to AI.');
  });

  it('refuses to resolve tickets outside the role department scope', () => {
    const gateway = createEcosystem();
    gateway.switchRole('work_permit_b2b');
    // tkt-002 belongs to visa_ops and is invisible to this role
    expect(() => gateway.resolveHandoffTicket('tkt-002', 'sneaky')).toThrow(/outside your department scope/);
    expect(gateway.getState().handoffTickets.find((t) => t.id === 'tkt-002')?.status).toBe('open');
  });

  it('combo orders land in revenue and pipeline as well', () => {
    const gateway = createEcosystem();
    const app = gateway.submitComboOrder({
      clientName: 'Tariqul Islam',
      applicant: { ...DEMO_APPLICANT, fullName: 'Tariqul Islam' },
      targetIso2: 'AE',
      category: 'e_visa',
      zeroHassle: true,
      flightUsd: 320,
      hotelNights: 4,
      itineraryDays: 6,
    });
    expect(app.kind).toBe('combo');
    expect(app.breakdown.discountUsd).toBeGreaterThan(0);
    expect(gateway.getRevenueSnapshot('today').grossRevenueUsd).toBe(164800 + app.breakdown.totalUsd);
    expect(
      gateway.getState().handoffTickets.some((t) => t.applicationId === app.id),
    ).toBe(true);
  });
});
