/**
 * Public Client Site footer + real legal modals.
 * `openLegalModal(key)` opens a policy from anywhere (auth modal, footer);
 * `LegalModalHost` renders the dialog. `openConcierge()` raises the
 * Ask Sara drawer via a tiny event so header/footer stay decoupled.
 */

import { useEffect, useState } from 'react';
import { Modal } from '@/shell/ui';

export type LegalDocKey = 'privacy' | 'terms' | 'refund' | 'concierge';

const OPEN_LEGAL_EVENT = 'bss:open-legal';
const OPEN_CONCIERGE_EVENT = 'bss:open-concierge';

export function openLegalModal(doc: LegalDocKey): void {
  window.dispatchEvent(new CustomEvent(OPEN_LEGAL_EVENT, { detail: { doc } }));
}

export function openConcierge(): void {
  window.dispatchEvent(new CustomEvent(OPEN_CONCIERGE_EVENT));
}

const LEGAL_DOCS: Record<LegalDocKey, { title: string; body: readonly string[] }> = {
  privacy: {
    title: 'Privacy Policy',
    body: [
      'BSS Global collects only the information needed to prepare and submit your visa application: identity and passport details, contact information, travel plans, and supporting financial or employment documents you choose to upload.',
      'Your documents are stored in your secure BSS Global account and shared only with the processing authority (embassy, visa application centre or e-Visa portal) and the service partners named in your application file (for example insurance or reservation providers). We never sell personal data.',
      'Staff access is role-based and audited. Phone numbers are masked for staff who do not need the full number. You may request export or deletion of your data at any time by contacting the concierge, subject to record-keeping duties we must follow for submitted applications.',
      'This site uses local storage to keep you signed in on your device. Analytics, where enabled, are aggregated and do not identify you.',
    ],
  },
  terms: {
    title: 'Terms of Service',
    body: [
      'BSS Global provides visa application assistance, travel arrangement and concierge services. We prepare, verify and submit applications on your behalf; the final decision rests solely with the issuing government authority.',
      'Quoted prices are transparent itemised totals (government fees + service fees + arranged components). Government fees are paid to the authority and are generally non-refundable once an application is submitted, regardless of the outcome.',
      'You are responsible for the accuracy of the information and documents you provide. Delays or refusals caused by false, incomplete or expired documents are outside our control; we will always show you exactly what a file needs before submission.',
      'Processing times shown are estimates based on current authority timelines and are not guarantees. We will keep you updated at every stage of your file.',
    ],
  },
  refund: {
    title: 'Refund Policy',
    body: [
      'Service fees are fully refundable while your file has not been submitted to the processing authority. Once submitted, government fees are non-refundable and our service fee is earned for the work performed.',
      'If we cancel or materially fail to deliver a service you paid for (for example an unfiled application), you are entitled to a full refund of the undelivered portion.',
      'Bundle components (insurance, reservations, translations) follow the same rule: refundable before use or issuance, non-refundable once issued to your file.',
      'Refunds are returned to the original payment method within 10 business days of approval.',
    ],
  },
  concierge: {
    title: 'Concierge Terms',
    body: [
      'The BSS Global concierge (including the AI travel assistant "Sara" and the 24/7 hotline) helps you plan trips, understand visa requirements and manage your application file. Automated assistants may draft documents and answers; every submission is verified by our team.',
      'Voice calls with AI agents are disclosed as AI at the start of the call. Human handoff is available at any time on request.',
      'The concierge can arrange flights, hotels, insurance and itineraries on your behalf at the prices shown before you confirm. Recommendations are advisory — final choices are always yours.',
      'Concierge availability is continuous but individual responses may be delayed during peak periods or when a file requires specialist review.',
    ],
  },
};

export function LegalModalHost() {
  const [doc, setDoc] = useState<LegalDocKey | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ doc: LegalDocKey }>).detail;
      if (detail?.doc) setDoc(detail.doc);
    };
    window.addEventListener(OPEN_LEGAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_LEGAL_EVENT, onOpen);
  }, []);

  if (!doc) return null;
  const content = LEGAL_DOCS[doc];
  return (
    <Modal title={content.title} testId={`legal-modal-${doc}`} onClose={() => setDoc(null)}>
      <div className="space-y-2.5">
        {content.body.map((paragraph) => (
          <p key={paragraph.slice(0, 32)} className="text-[11.5px] font-medium leading-relaxed text-[#0B2545]/75">
            {paragraph}
          </p>
        ))}
        <p className="text-[10px] font-semibold text-[#0B2545]/45">Last updated 16 December 2026 · BSS Global</p>
      </div>
    </Modal>
  );
}

export function SiteFooter() {
  const links: ReadonlyArray<{ key: LegalDocKey; label: string; testId: string }> = [
    { key: 'privacy', label: 'Privacy Policy', testId: 'footer-privacy' },
    { key: 'terms', label: 'Terms of Service', testId: 'footer-terms' },
    { key: 'refund', label: 'Refund Policy', testId: 'footer-refund' },
    { key: 'concierge', label: 'Concierge Terms', testId: 'footer-concierge' },
  ];
  return (
    <footer data-testid="site-footer" className="rounded-[18px] border border-[#0B2545]/10 bg-white px-4 py-5">
      <div className="text-[13px] font-extrabold text-[#0B2545]">BSS Global</div>
      <p className="mt-1 text-[10.5px] font-medium leading-relaxed text-[#0B2545]/60">
        AI visa, travel and concierge services — transparent fees, 24/7 support, end-to-end file handling.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {links.map((link) => (
          <button
            key={link.key}
            type="button"
            data-testid={link.testId}
            onClick={() => openLegalModal(link.key)}
            className="rounded-lg border border-[#0B2545]/10 bg-[#F4F7FB] px-2.5 py-2 text-left text-[10.5px] font-bold text-[#0B2545] hover:bg-[#E9EFF8]"
          >
            {link.label}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-0.5 text-[10px] font-semibold text-[#0B2545]/55">
        <p>Contact: 24/7 concierge on this site · support@bssglobal.app</p>
        <p>© 2026 BSS Global. All rights reserved.</p>
      </div>
    </footer>
  );
}
