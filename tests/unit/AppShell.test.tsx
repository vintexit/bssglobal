// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createEcosystem } from '@/services/apiGateway';
import { AppShell } from '@/shell/AppShell';

afterEach(cleanup);

// jsdom keeps window.location across tests — reset to the client URL.
beforeEach(() => {
  window.history.replaceState({}, '', '/');
  // Demo mode ON for feature tests (role switcher + instant portal access);
  // the production staff gate itself is asserted in tests/e2e/production-hardening.spec.ts.
  window.sessionStorage.setItem('bssglobal.demo', '1');
});

/** Simulate a URL change (bookmarks, back/forward) via the popstate router. */
function goTo(path: string) {
  window.history.pushState({}, '', path);
  fireEvent.popState(window);
}

describe('AppShell — 3-zone mobile-first layout', () => {
  it('renders the fixed header, scrollable viewport, and floating nav capsule', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    expect(screen.getByTestId('app-header')).toBeTruthy();
    expect(screen.getByTestId('scroll-viewport')).toBeTruthy();
    expect(screen.getByTestId('bottom-nav')).toBeTruthy();
    expect(screen.getByTestId('nav-item-visas')).toBeTruthy();
    expect(screen.getByTestId('nav-active-pill')).toBeTruthy();
  });

  it('keeps the client site clean — no portal buttons, role, or theme controls', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    // Client site is public-facing: zero internal tooling in the header.
    expect(screen.queryByTestId('role-switcher')).toBeNull();
    expect(screen.queryByTestId('theme-toggle')).toBeNull();
    expect(screen.queryByTestId('portal-link-admin')).toBeNull();
    expect(screen.queryByTestId('portal-link-cockpit')).toBeNull();

    // Staff tools appear only on the staff portal (separate URL). Admin and
    // cockpit are one place, so there is exactly one staff entry.
    goTo('/admin');
    expect(screen.getByTestId('portal-link-admin')).toBeTruthy();
    expect(screen.queryByTestId('portal-link-client')).toBeNull();
    expect(screen.queryByTestId('portal-link-cockpit')).toBeNull();
    expect(screen.getByTestId('role-switcher')).toBeTruthy();
    expect(screen.getByTestId('theme-toggle')).toBeTruthy();
  });

  it('portals live at separate URLs and stay in sync with the address bar', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    // The old cockpit address now lands in the merged admin portal.
    goTo('/cockpit');
    expect(gateway.getState().session.activePortal).toBe('admin');
    expect(screen.getByTestId('admin-overview')).toBeTruthy();

    // Every section has its own page; the dashboard is its own URL.
    goTo('/admin/dashboard');
    expect(gateway.getState().session.activePortal).toBe('admin');
    expect(screen.getByTestId('admin-page-dashboard')).toBeTruthy();
    expect(screen.getByTestId('revenue-period-today')).toBeTruthy();

    // The cockpit sections are admin pages now.
    goTo('/admin/gateway');
    expect(screen.getByTestId('admin-page-gateway')).toBeTruthy();

    goTo('/');
    expect(gateway.getState().session.activePortal).toBe('client');
    // Home is the landing page now; the wizard lives in the Visas tab.
    expect(screen.getByTestId('home-banner')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nav-item-visas'));
    expect(screen.getByTestId('client-open-wizard')).toBeTruthy();
  });

  it('admin is one place: a section card opens its own page', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);
    goTo('/admin');

    expect(window.location.pathname).toBe('/admin');
    expect(screen.getByTestId('admin-overview')).toBeTruthy();
    expect(screen.queryByTestId('portal-link-client')).toBeNull();
    expect(screen.queryByTestId('portal-link-cockpit')).toBeNull();

    fireEvent.click(screen.getByTestId('admin-card-dashboard'));
    expect(window.location.pathname).toBe('/admin/dashboard');
    expect(screen.getByTestId('admin-page-dashboard')).toBeTruthy();

    fireEvent.click(screen.getByTestId('admin-back'));
    expect(window.location.pathname).toBe('/admin');
    expect(screen.getByTestId('admin-overview')).toBeTruthy();
  });

  it('runs the wizard with OCR scan and syncs the order to admin revenue', async () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);
    const before = gateway.getState().applications.length;

    // Open the Zero-Hassle wizard from the Visas tab
    fireEvent.click(screen.getByTestId('nav-item-visas'));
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
    goTo('/admin');
    const snapshot = gateway.getRevenueSnapshot('today');
    expect(snapshot.grossRevenueUsd).toBeGreaterThan(164800);
  });

  it('gates the API Gateway tab by role', async () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);
    goTo('/cockpit');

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

    goTo('/admin');
    expect(gateway.getState().session.theme).toBe('light');
    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(gateway.getState().session.theme).toBe('dark');
    expect(container.querySelector('[data-theme="dark"]')).toBeTruthy();

    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(gateway.getState().session.theme).toBe('light');
  });

  it('production mode: /admin and /cockpit are denied behind the staff sign-in gate', () => {
    // No demo mode, no signed-in staff session — portals must stay locked.
    window.sessionStorage.removeItem('bssglobal.demo');
    window.localStorage.removeItem('bssglobal.staff.session');
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    goTo('/admin');
    expect(screen.getByTestId('staff-login-gate')).toBeTruthy();
    expect(screen.queryByTestId('revenue-period-today')).toBeNull();

    goTo('/cockpit');
    expect(screen.getByTestId('staff-login-gate')).toBeTruthy();
    expect(screen.queryByTestId('cockpit-ops-board')).toBeNull();
  });
});
