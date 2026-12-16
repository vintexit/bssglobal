/**
 * Portal 1 — BSS Global Client (Atlys + ShareTrip hybrid experience).
 *
 * PRIVACY RULE: this portal is 100% free of internal vocabulary
 * ("B2B API", "GDS", "Third-Party Vendors") — everything is presented
 * as the BSS Global All-Inclusive Zero-Hassle Concierge.
 *
 * Sub-navigation (bottom capsule): Visas · Travel · Combos ·
 * My Trips · Office. The AI Concierge lives in a floating drawer.
 */

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Toast } from '@/shell/ui';
import { ApplicationWizard } from '@/portals/client/ApplicationWizard';
import type { WizardLaunch } from '@/portals/client/ApplicationWizard';
import { ComboDeals } from '@/portals/client/ComboDeals';
import { ConciergeDrawer } from '@/portals/client/ConciergeDrawer';
import { MyTrips } from '@/portals/client/MyTrips';
import { OfficeQRTab } from '@/portals/client/OfficeQRTab';
import { TravelHub } from '@/portals/client/TravelHub';
import { VisasDirectory } from '@/portals/client/VisasDirectory';

export function ClientPortal({ gateway, activeTab }: { gateway: ApiGateway; activeTab: string }) {
  const state = useEcosystem(gateway);
  const [wizard, setWizard] = useState<WizardLaunch | null>(null);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  return (
    <>
      {activeTab === 'visas' && (
        <VisasDirectory
          gateway={gateway}
          onApply={(iso2, category) => setWizard({ mode: 'visa', iso2, category })}
        />
      )}
      {activeTab === 'travel' && <TravelHub showToast={showToast} />}
      {activeTab === 'combos' && <ComboDeals gateway={gateway} onBook={(combo) => setWizard({ mode: 'combo', combo })} />}
      {activeTab === 'trips' && <MyTrips gateway={gateway} />}
      {activeTab === 'office' && (
        <OfficeQRTab gateway={gateway} showToast={showToast} />
      )}

      {/* Floating AI Travel & Visa Concierge entry */}
      <button
        type="button"
        data-testid="concierge-fab"
        onClick={() => setConciergeOpen(true)}
        className="fixed bottom-[92px] right-3 z-40 flex items-center gap-1.5 rounded-full bg-[#0B2545] px-3.5 py-2.5 text-[12px] font-bold text-white shadow-[0_12px_32px_rgba(11,37,69,0.4)]"
      >
        <MessageCircle size={15} strokeWidth={2.5} />
        Ask&nbsp;Sara
        <Sparkles size={12} className="text-[#FFD9A8]" />
      </button>

      {conciergeOpen && <ConciergeDrawer onClose={() => setConciergeOpen(false)} />}

      {wizard && (
        <ApplicationWizard
          gateway={gateway}
          launch={wizard}
          onClose={() => setWizard(null)}
          onOrderPlaced={(applicationId) => {
            showToast(`Order ${applicationId} confirmed — live across all portals.`);
          }}
        />
      )}

      {toast && <Toast message={toast} />}

      {/* invisible sync counter anchor used by tests */}
      <span className="sr-only" data-testid="client-application-count">
        {state.applications.length}
      </span>
    </>
  );
}
