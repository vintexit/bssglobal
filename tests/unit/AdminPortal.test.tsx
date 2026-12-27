// @vitest-environment jsdom
/** The admin portal must read like a control center: KPIs, actions, a rail. */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from '@/shell/AppShell';
import { createEcosystem } from '@/services/apiGateway';

afterEach(cleanup);

// Same demo session the shell tests use, so the staff gate stays out of the way.
beforeEach(() => {
  window.history.replaceState({}, '', '/');
  window.sessionStorage.setItem('bssglobal.demo', '1');
});

function goTo(path: string) {
  window.history.pushState({}, '', path);
  fireEvent.popState(window);
}

describe('admin control center', () => {
  it('opens on a dashboard with live numbers and useful actions', () => {
    render(<AppShell gateway={createEcosystem()} />);
    goTo('/admin');

    expect(screen.getByTestId('admin-overview')).toBeTruthy();
    expect(screen.getByTestId('admin-sidebar')).toBeTruthy();
    expect(screen.getByTestId('admin-chip-rail')).toBeTruthy();
    // the numbers an operator acts on
    expect(screen.getByText('Revenue today')).toBeTruthy();
    expect(screen.getByText('Visa checks waiting')).toBeTruthy();
    expect(screen.getByText('Open handoffs')).toBeTruthy();
    expect(screen.getByText('Live destinations')).toBeTruthy();
    // and the shortcuts to them
    for (const id of ['check-desk', 'files', 'installments', 'radar', 'calls', 'dashboard']) {
      expect(screen.getByTestId(`admin-quick-${id}`)).toBeTruthy();
    }
  });

  it('keeps the cockpit door and gives it its own page', () => {
    const gateway = createEcosystem();
    render(<AppShell gateway={gateway} />);
    goTo('/admin');

    fireEvent.click(screen.getByTestId('portal-link-cockpit'));
    expect(window.location.pathname).toBe('/admin/cockpit');
    expect(screen.getByTestId('admin-page-cockpit')).toBeTruthy();
    expect(screen.getByTestId('admin-cockpit-calls')).toBeTruthy();
    expect(screen.getByTestId('admin-cockpit-studio')).toBeTruthy();
  });

  it('no longer offers the client portal inside admin', () => {
    render(<AppShell gateway={createEcosystem()} />);
    goTo('/admin');
    expect(screen.queryByTestId('portal-link-client')).toBeNull();
  });
});
