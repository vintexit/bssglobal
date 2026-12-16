// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createEcosystem } from '@/services/apiGateway';
import { AppShell } from '@/shell/AppShell';

afterEach(cleanup);

describe('AppShell — 3-zone mobile-first layout', () => {
  it('renders the fixed header, scrollable viewport, and floating nav capsule', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    expect(screen.getByTestId('app-header')).toBeTruthy();
    expect(screen.getByTestId('scroll-viewport')).toBeTruthy();
    expect(screen.getByTestId('bottom-nav')).toBeTruthy();
    expect(screen.getByTestId('water-drop-lens')).toBeTruthy();

    for (const id of ['client', 'admin', 'cockpit']) {
      expect(screen.getByTestId(`portal-segment-${id}`)).toBeTruthy();
    }
  });

  it('switching portals swaps content and nav tabs while sharing state', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    fireEvent.click(screen.getByTestId('portal-segment-cockpit'));
    expect(gateway.getState().session.activePortal).toBe('cockpit');
    expect(screen.getByTestId('nav-item-calls')).toBeTruthy();
    expect(screen.getByTestId('nav-item-gateway')).toBeTruthy();

    fireEvent.click(screen.getByTestId('portal-segment-admin'));
    expect(screen.getByTestId('revenue-period-today')).toBeTruthy();
  });

  it('runs the wizard with OCR scan and syncs the order to admin revenue', async () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);
    const before = gateway.getState().applications.length;

    // Open the Zero-Hassle wizard from the Visas directory
    fireEvent.click(screen.getByTestId('client-open-wizard'));
    expect(screen.getByTestId('application-wizard')).toBeTruthy();

    // Step 1 — simulated passport OCR populates applicant fields
    fireEvent.click(screen.getByTestId('wizard-ocr-scan'));
    await waitFor(
      () =>
        expect((screen.getByTestId('applicant-fullName') as HTMLInputElement).value).toBe('Demo Traveler'),
      { timeout: 2500 },
    );

    // Step 3 — checkout with the Zero-Hassle package
    fireEvent.click(screen.getByTestId('client-checkout'));
    await waitFor(() => expect(screen.getByTestId('wizard-success')).toBeTruthy());
    expect(gateway.getState().applications).toHaveLength(before + 1);

    // Cross-portal live sync: Admin revenue reflects the new order
    fireEvent.click(screen.getByTestId('portal-segment-admin'));
    const snapshot = gateway.getRevenueSnapshot('today');
    expect(snapshot.grossRevenueUsd).toBeGreaterThan(164800);
  });

  it('gates the API Gateway tab by role', async () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    fireEvent.click(screen.getByTestId('portal-segment-cockpit'));
    fireEvent.click(screen.getByTestId('nav-item-gateway'));
    // default session role is super_admin → gateway registry visible
    expect(screen.getByText(/Supabase PostgreSQL/)).toBeTruthy();

    fireEvent.click(screen.getByTestId('role-switcher'));
    fireEvent.click(screen.getByTestId('role-option-visa_consultant'));
    expect(gateway.getState().session.activeRole).toBe('visa_consultant');
    fireEvent.click(screen.getByTestId('nav-item-gateway'));
    expect(screen.getByText(/Super Admin exclusive/)).toBeTruthy();
  });

  it('toggles Light/Dark glass mode from the header on glass portals', () => {
    const gateway = createEcosystem();
    const { container } = render(<AppShell gateway={gateway} />);

    // Client portal is daylight — no theme toggle
    expect(screen.queryByTestId('theme-toggle')).toBeNull();

    fireEvent.click(screen.getByTestId('portal-segment-admin'));
    expect(gateway.getState().session.theme).toBe('light');
    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(gateway.getState().session.theme).toBe('dark');
    expect(container.querySelector('[data-theme="dark"]')).toBeTruthy();

    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(gateway.getState().session.theme).toBe('light');
  });
});
