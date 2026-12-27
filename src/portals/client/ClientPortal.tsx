/**
 * Portal 1 — BSS Global Client (Atlys + ShareTrip hybrid experience).
 *
 * PRIVACY RULE: this portal is 100% free of internal vocabulary
 * ("B2B API", "GDS", "Third-Party Vendors") — everything is presented
 * as the BSS Global All-Inclusive Zero-Hassle Concierge.
 *
 * Views: the tabbed directory (Visas · Travel · Combos · My Trips ·
 * Office), plus the dedicated /visa/:countrySlug country pages. The
 * AI Concierge lives in a floating drawer; account auth (Sign In /
 * Sign Up / Demo) gates personal history (My Trips, Office QR).
 */

import { useEffect, useRef, useState } from 'react';
import { LockKeyhole, MessageCircle, Sparkles } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { openAuthModal, savedProfile, useClientAuth } from '@/services/clientAuth';
import { countrySlug } from '@/data/destinationArt';
import { Toast } from '@/shell/ui';
import { ApplicationWizard } from '@/portals/client/ApplicationWizard';
import type { WizardLaunch } from '@/portals/client/ApplicationWizard';
import { AuthModal } from '@/portals/client/AuthModal';
import { ComboDeals } from '@/portals/client/ComboDeals';
import { HomeLanding } from '@/portals/client/HomeLanding';
import { ConciergeDrawer } from '@/portals/client/ConciergeDrawer';
import { CountryVisaPage } from '@/portals/client/CountryVisaPage';
import DocumentVaultPanel from '@/portals/client/DocumentVaultPanel';
import { MyTrips } from '@/portals/client/MyTrips';
import { LegalModalHost, SiteFooter } from '@/portals/client/SiteFooter';
import { OfficeQRTab } from '@/portals/client/OfficeQRTab';
import { TravelHub } from '@/portals/client/TravelHub';
import { VisasDirectory } from '@/portals/client/VisasDirectory';

function LoginPrompt({ what, verb = 'live' }: { what: string; verb?: 'live' | 'lives' }) {
  return (
    <div
      data-testid="login-required-prompt"
      className="rounded-[18px] border border-[#0B2545]/10 bg-white p-6 text-center shadow-[0_8px_24px_rgba(11,37,69,0.08)]"
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#006CE4]/10 text-[#006CE4]">
        <LockKeyhole size={22} strokeWidth={2.2} />
      </span>
      <h2 className="mt-2 text-[15px] font-extrabold text-[#0B2545]">Sign in to view your {what}</h2>
      <p className="mt-1 text-[11px] font-semibold leading-relaxed text-[#0B2545]/60">
        Your {what} {verb} in your secure BSS Global account. Browsing visas and travel stays free — no account needed.
      </p>
      <button
        type="button"
        data-testid="prompt-signin-btn"
        onClick={openAuthModal}
        className="mt-3 rounded-full bg-[#006CE4] px-6 py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
      >
        Sign In / Sign Up
      </button>
    </div>
  );
}

export function ClientPortal({
  gateway,
  activeTab,
  visaSlug,
  onNavigateVisa,
}: {
  gateway: ApiGateway;
  activeTab: string;
  visaSlug: string | null;
  onNavigateVisa: (slug: string | null) => void;
}) {
  const state = useEcosystem(gateway);
  const { user } = useClientAuth();
  const [wizard, setWizard] = useState<WizardLaunch | null>(null);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [ctaInViewport, setCtaInViewport] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // "Ask Sara" never overlaps a primary CTA: the FAB steps aside (unmounts)
  // while any [data-primary-cta] button is visible in the scroll viewport.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const targets = Array.from(document.querySelectorAll('[data-primary-cta]'));
    if (targets.length === 0) {
      setCtaInViewport(false);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setCtaInViewport(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.05 },
    );
    for (const target of targets) observer.observe(target);
    return () => observer.disconnect();
  }, [activeTab, visaSlug, wizard, user]);

  // Header support badge (and any "open concierge" trigger) raises the drawer.
  useEffect(() => {
    const onOpen = () => setConciergeOpen(true);
    window.addEventListener('bss:open-concierge', onOpen);
    return () => window.removeEventListener('bss:open-concierge', onOpen);
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // Resolve the /visa/:countrySlug route to a country (null → not found).
  const visaCountry = visaSlug
    ? state.countries.find((c) => countrySlug(c.name) === visaSlug) ?? null
    : null;

  return (
    <>
      {visaSlug ? (
        visaCountry ? (
          <CountryVisaPage
            gateway={gateway}
            iso2={visaCountry.iso2}
            onApply={(iso2, category) => setWizard({ mode: 'visa', iso2, category })}
            onBack={() => onNavigateVisa(null)}
          />
        ) : (
          <div data-testid="country-visa-page" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-6 text-center">
            <h2 className="text-[15px] font-extrabold text-[#0B2545]">Destination not found</h2>
            <p className="mt-1 text-[11px] font-semibold text-[#0B2545]/60">That country page does not exist (yet).</p>
            <button
              type="button"
              data-testid="visa-back"
              onClick={() => onNavigateVisa(null)}
              className="mt-3 rounded-full bg-[#006CE4] px-6 py-2.5 text-[12px] font-bold text-white"
            >
              Browse all destinations
            </button>
          </div>
        )
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeLanding
              gateway={gateway}
              onOpenVisas={() => gateway.setActiveTab('client', 'visas')}
              onOpenCountry={(slug) => onNavigateVisa(slug)}
              onOpenTrips={() => gateway.setActiveTab('client', 'trips')}
            />
          )}
          {activeTab === 'visas' && (
            <VisasDirectory
              gateway={gateway}
              onApply={(iso2, category) => setWizard({ mode: 'visa', iso2, category })}
              onNavigateVisa={(slug) => onNavigateVisa(slug)}
            />
          )}
          {activeTab === 'travel' && <TravelHub showToast={showToast} />}
          {activeTab === 'combos' && <ComboDeals gateway={gateway} onBook={(combo) => setWizard({ mode: 'combo', combo })} />}
          {activeTab === 'trips' && (user ? <MyTrips gateway={gateway} /> : <LoginPrompt what="trips" />)}
          {activeTab === 'documents' &&
            (user ? (
              <section data-testid="client-documents">
                <h2 className="text-[16px] font-extrabold text-[#0B2545]">My Documents</h2>
                <p className="mt-0.5 text-[11.5px] font-semibold text-[#0B2545]/60">
                  Upload once — our AI screens every file and the embassy pack builds itself.
                </p>
                <div className="mt-3 rounded-[18px] border border-[#0B2545]/10 bg-[#0B2545] p-3.5">
                  <DocumentVaultPanel
                    gateway={gateway}
                    applicantName={user.fullName}
                  />
                </div>
              </section>
            ) : (
              <LoginPrompt what="documents" />
            ))}
          {activeTab === 'office' &&
            (user ? <OfficeQRTab gateway={gateway} showToast={showToast} /> : <LoginPrompt what="Office QR history" verb="lives" />)}
        </>
      )}

      {/* Public site footer — legal pages live in real modals */}
      <SiteFooter />

      {/* Floating AI Travel & Visa Concierge entry — hidden over primary CTAs */}
      {!ctaInViewport && (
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
      )}

      {conciergeOpen && <ConciergeDrawer onClose={() => setConciergeOpen(false)} />}

      {wizard && (
        <ApplicationWizard
          gateway={gateway}
          launch={wizard}
          prefill={savedProfile()}
          onClose={() => setWizard(null)}
          onOrderPlaced={(applicationId) => {
            showToast(`Order ${applicationId} confirmed — live across all portals.`);
          }}
        />
      )}

      <AuthModal />
      <LegalModalHost />

      {toast && <Toast message={toast} />}

      {/* invisible sync counter anchor used by tests */}
      <span className="sr-only" data-testid="client-application-count">
        {state.applications.length}
      </span>
    </>
  );
}
