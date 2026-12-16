// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
    expect(screen.getByTestId('edit-ai-skills')).toBeTruthy();

    fireEvent.click(screen.getByTestId('portal-segment-admin'));
    expect(screen.getByTestId('revenue-period-today')).toBeTruthy();
  });

  it('shows live cross-portal sync: client order bumps admin revenue', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    fireEvent.click(screen.getByTestId('client-apply-zero-hassle'));
    expect(gateway.getState().applications).toHaveLength(1);
    expect(screen.getByTestId('client-last-order')).toBeTruthy();

    fireEvent.click(screen.getByTestId('portal-segment-admin'));
    const snapshot = gateway.getRevenueSnapshot('today');
    expect(snapshot.grossRevenueUsd).toBeGreaterThan(164800);
  });

  it('gates the API Gateway panel by role', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);

    fireEvent.click(screen.getByTestId('portal-segment-cockpit'));
    // default session role is super_admin → gateway rows visible
    expect(screen.getByText(/Supabase PostgreSQL/)).toBeTruthy();

    fireEvent.click(screen.getByTestId('role-switcher'));
    fireEvent.click(screen.getByTestId('role-option-visa_consultant'));
    expect(gateway.getState().session.activeRole).toBe('visa_consultant');
    expect(screen.getByText(/API Gateway tab is Super Admin exclusive/)).toBeTruthy();
  });
});
