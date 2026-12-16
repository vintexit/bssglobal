/**
 * Portal 2 — Super Admin Command Center.
 * True Reflective Water-Drop Liquid Glass in Light & Dark mode
 * (toggled from the top header) over flowing depth orbs + grid.
 *
 * Modules: Master Brain hotline · Founder voice-clone autopilot ·
 * Financial intelligence chart · Staff attendance radar ·
 * Executive escalation override & role access matrix.
 */

import { useEffect, useRef } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { AdminModules } from '@/portals/admin/AdminModules';
import { MasterBrainModule } from '@/portals/admin/MasterBrainSheet';
import { RoleAccessMatrix } from '@/portals/admin/RoleAccessMatrix';

export function AdminPortal({
  gateway,
  activeTab,
  theme,
}: {
  gateway: ApiGateway;
  activeTab: string;
  theme: Theme;
}) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const section = sectionRefs.current[activeTab];
    // jsdom (unit tests) does not implement scrollIntoView
    section?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [activeTab]);

  const bindSection = (id: string) => (el: HTMLElement | null) => {
    sectionRefs.current[id] = el;
  };

  return (
    <div className={`space-y-3.5 ${skin.page}`}>
      <GlassBackdrop theme={theme} />

      <section ref={bindSection('dashboard')} data-testid="admin-financials">
        <AdminModules.FinancialModule gateway={gateway} theme={theme} />
      </section>

      <section ref={bindSection('ai-brain')} data-testid="admin-ai-brain">
        <MasterBrainModule gateway={gateway} theme={theme} />
        <div className="mt-3.5">
          <AdminModules.FounderAutopilot theme={theme} />
        </div>
      </section>

      <section ref={bindSection('staff')} data-testid="admin-staff">
        <AdminModules.AttendanceRadar gateway={gateway} theme={theme} />
      </section>

      <section ref={bindSection('overrides')} data-testid="admin-overrides">
        <AdminModules.EscalationOverride gateway={gateway} theme={theme} />
        <div className="mt-3.5">
          <RoleAccessMatrix gateway={gateway} theme={theme} />
        </div>
      </section>
    </div>
  );
}
