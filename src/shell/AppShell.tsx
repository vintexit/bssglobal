/**
 * AppShell — the strict 3-zone mobile-first layout:
 *   Zone 1: fixed 56px portal/role header        (shrink-0)
 *   Zone 2: scrollable viewport with 96px        (flex-1 min-h-0)
 *           bottom clearance (`pb-[96px]`)
 *   Zone 3: floating 64px bottom nav capsule     (fixed bottom-3)
 *
 * Header and floating nav can never overlap content by construction:
 * zone 2 is the only scrolling surface and it reserves full clearance.
 *
 * Theming: the Client portal stays in the clean daylight brand theme;
 * Admin + Cockpit render the reflective liquid-glass canvas in the
 * session Light/Dark mode (toggled from the header).
 */

import { useEffect, useRef, useState } from 'react';
import { apiGateway, type ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { demoModeEnabled } from '@/services/productionFlags';
import { staffGateActive, useStaffAuth } from '@/services/staffAuth';
import StaffGate from '@/portals/staff/StaffGate';
import { BottomNav } from '@/shell/BottomNav';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { PortalHeader } from '@/shell/PortalHeader';
import { Toast } from '@/shell/ui';
import { onPortalPopState, parseLocation, pushAdminSection, pushPortalPath, pushVisaPath } from '@/shell/routing';
import { NotFoundView } from '@/shell/NotFoundView';
import { AdminPortal } from '@/portals/admin/AdminPortal';
import { ClientPortal } from '@/portals/client/ClientPortal';
import type { PortalId, StaffRole, Theme } from '@/types/ecosystem';

export function AppShell({ gateway = apiGateway }: { gateway?: ApiGateway }) {
  const state = useEcosystem(gateway);
  const { activePortal, activeRole, activeTabByPortal, theme } = state.session;
  const [visaSlug, setVisaSlug] = useState<string | null>(() => parseLocation().visaSlug);
  const [adminPage, setAdminPage] = useState<string | null>(() => parseLocation().section);
  const [notFound, setNotFound] = useState<boolean>(() => parseLocation().notFound);
  const { user: staffUser } = useStaffAuth();
  const demoMode = demoModeEnabled();

  // Production: internal portals sit behind the staff auth gate. Demo mode
  // (?demo=true) keeps the instant switcher experience for previews/QA.
  const gateActive = (portal: 'admin' | 'cockpit'): boolean =>
    staffGateActive(portal, demoMode, staffUser);

  // Keep the active RBAC role aligned with the signed-in staff member.
  useEffect(() => {
    if (!demoMode && staffUser && staffUser.role !== activeRole) {
      gateway.switchRole(staffUser.role);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffUser?.id, demoMode]);

  // Live API failures surface loudly instead of silently faking success.
  const [apiError, setApiError] = useState<string | null>(null);
  useEffect(() => {
    const onError = (event: Event) => {
      const message = (event as CustomEvent<{ message: string }>).detail?.message;
      if (message) setApiError(message);
    };
    window.addEventListener('bss:api-error', onError);
    return () => window.removeEventListener('bss:api-error', onError);
  }, []);
  useEffect(() => {
    if (!apiError) return;
    const timer = setTimeout(() => setApiError(null), 7000);
    return () => clearTimeout(timer);
  }, [apiError]);

  // URL-driven views: / = Client, /admin = Admin, /cockpit = Cockpit,
  // /visa/:slug = dedicated Country Visa Page. Navigation is client-side
  // (pushState / popstate) so the app never reloads — the apiGateway
  // singleton stays mounted and the central database + live cross-portal
  // sync keep working across every move.
  useEffect(() => {
    const fromUrl = parseLocation();
    if (fromUrl.portal !== state.session.activePortal) gateway.switchPortal(fromUrl.portal);
    setVisaSlug(fromUrl.visaSlug);
    setAdminPage(fromUrl.section);
    setNotFound(fromUrl.notFound);
    return onPortalPopState((loc) => {
      gateway.switchPortal(loc.portal);
      setVisaSlug(loc.visaSlug);
      setAdminPage(loc.section);
      setNotFound(loc.notFound);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSwitchPortal = (portal: PortalId) => {
    // The cockpit lives inside admin, so its door opens that page directly.
    if (portal === 'cockpit') {
      pushAdminSection('cockpit');
      setAdminPage('cockpit');
      gateway.switchPortal('admin');
      resetScroll();
      return;
    }
    pushPortalPath(portal);
    setAdminPage(null);
    setVisaSlug(null);
    setNotFound(false);
    gateway.switchPortal(portal);
    resetScroll();
  };

  const onNavigateVisa = (slug: string | null) => {
    if (slug) {
      pushVisaPath(slug);
      gateway.switchPortal('client');
    } else {
      pushPortalPath('client');
    }
    setVisaSlug(slug);
    setNotFound(false);
    resetScroll();
  };

  const onSwitchRole = (role: StaffRole) => gateway.switchRole(role);
  const scrollRef = useRef<HTMLElement | null>(null);
  const resetScroll = () => {
    // Tab switches always start at the top — no stuck scroll positions.
    try {
      scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    }
  };
  const onOpenAdminSection = (id: string | null) => {
    pushAdminSection(id);
    setAdminPage(id);
    resetScroll();
  };
  const onSelectTab = (tab: string) => {
    // Admin sections are real pages, so a tab tap changes the address.
    if (activePortal === 'admin') {
      onOpenAdminSection(tab === 'overview' ? null : tab);
      return;
    }
    // Leaving a country page for a tab always returns to the client root URL.
    if (visaSlug) onNavigateVisa(null);
    gateway.setActiveTab(activePortal, tab);
    resetScroll();
  };
  const onToggleTheme = () => gateway.setTheme(theme === 'dark' ? 'light' : 'dark');

  // Client = daylight always; Admin/Cockpit follow the session theme.
  const shellTheme: Theme = activePortal === 'client' ? 'light' : theme;
  const shellBg =
    activePortal === 'client' ? 'bg-[#F4F7FB]' : shellTheme === 'dark' ? 'bg-[#05070C]' : 'bg-[#EEF3FA]';

  return (
    <div data-theme={shellTheme} className={`relative flex h-dvh w-full flex-col overflow-hidden ${shellBg}`}>
      {activePortal !== 'client' && <GlassBackdrop theme={shellTheme} />}

      {/* Zone 1 — top header (56px, never overlaps content) */}
      <PortalHeader
        activePortal={activePortal}
        activeRole={activeRole}
        theme={shellTheme}
        onSwitchPortal={onSwitchPortal}
        onSwitchRole={onSwitchRole}
        onToggleTheme={onToggleTheme}
        onSelectTab={onSelectTab}
      />

      {/* Zone 2 — the single scrollable viewport */}
      <main
        ref={scrollRef}
        data-testid="scroll-viewport"
        className="relative z-10 flex-1 min-h-0 space-y-3.5 overflow-y-auto overflow-x-hidden px-3 pt-2 pb-[128px]"
      >
        {activePortal === 'client' && notFound && (
          <NotFoundView onHome={() => onSwitchPortal('client')} />
        )}
        {activePortal === 'client' && !notFound && (
          <ClientPortal
            gateway={gateway}
            activeTab={activeTabByPortal.client}
            visaSlug={visaSlug}
            onNavigateVisa={onNavigateVisa}
          />
        )}
        {activePortal === 'admin' &&
          (gateActive('admin') ? (
            <StaffGate portal="admin" gateway={gateway} />
          ) : (
            <AdminPortal gateway={gateway} section={adminPage} theme={theme} onOpenSection={onOpenAdminSection} />
          ))}
      </main>

      {/* Zone 3 — floating bottom capsule with water-drop lens */}
      {/* Live API failure toast — errors never pass silently */}
      {/* Staff-only: a public visitor must never see backend plumbing. */}
      {apiError && activePortal !== 'client' && (
        <Toast message={`Live API error — ${apiError}`} tone="coral" />
      )}

      <BottomNav
        portal={activePortal}
        activeTab={activePortal === 'admin' ? adminPage ?? 'overview' : activeTabByPortal[activePortal]}
        theme={shellTheme}
        onSelect={onSelectTab}
      />
    </div>
  );
}
