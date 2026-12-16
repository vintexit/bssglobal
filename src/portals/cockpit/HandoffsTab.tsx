/**
 * Handoffs — AI-to-human queue, strictly filtered by the active
 * role's department (mirrors SQL RLS). Resolve drawer logs notes
 * and hands the case back to AI.
 */

import { useEffect, useState } from 'react';
import { ArrowRightLeft, Lock, StickyNote } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import { Sheet } from '@/shell/ui';
import type { HandoffTicket, Theme } from '@/types/ecosystem';

const STATUS_TONE: Record<HandoffTicket['status'], 'chipBlue' | 'chipGreen' | 'chipCoral' | 'chipNavy'> = {
  open: 'chipCoral',
  in_progress: 'chipBlue',
  resolved: 'chipGreen',
  handed_back: 'chipGreen',
};

export function HandoffsTab({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);
  const canResolve = gateway.can('resolve_handoff');
  const allAccess = gateway.can('view_all_handoffs');
  const tickets = gateway.getVisibleHandoffTickets();
  const activeUser = gateway.getActiveUser();

  const [resolving, setResolving] = useState<HandoffTicket | null>(null);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <>
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
            <ArrowRightLeft size={16} className="text-[#006CE4]" /> AI-to-Human Handoff Queue
          </h2>
          <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${allAccess ? skin.chipGreen : skin.chipBlue}`}>
            {allAccess ? 'All departments' : `Filtered: ${activeUser.department}`}
          </span>
        </div>
        <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
          {allAccess
            ? 'Manager view — cases from every department.'
            : 'You see cases for your department (and anything assigned to you).'}
        </p>
      </section>

      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <div className="space-y-2">
          {tickets.map((ticket) => (
            <div key={ticket.id} data-testid="handoff-ticket" className={`px-3 py-2.5 ${skin.panel}`}>
              <div className="flex items-start justify-between gap-2">
                <div className={`min-w-0 text-[11px] font-semibold leading-snug ${skin.heading}`}>
                  {ticket.summary}
                </div>
                {ticket.escalated && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[8px] font-bold ${skin.chipCoral}`}>
                    stuck
                  </span>
                )}
              </div>

              {ticket.notes.length > 0 && (
                <div className={`mt-1.5 flex items-start gap-1 text-[9px] font-semibold ${skin.muted}`}>
                  <StickyNote size={9} className="mt-0.5 shrink-0" />
                  <span className="line-clamp-2">{ticket.notes[ticket.notes.length - 1]}</span>
                </div>
              )}

              <div className="mt-1.5 flex items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin.chipNavy}`}>
                  {ticket.department}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin[STATUS_TONE[ticket.status]]}`}>
                  {ticket.status.replace(/_/g, ' ')}
                </span>
                <button
                  type="button"
                  data-testid="resolve-handoff"
                  disabled={!canResolve}
                  onClick={() => {
                    setResolving(ticket);
                    setNote('');
                  }}
                  className={`ml-auto px-2.5 py-1 text-[9px] font-bold ${skin.btnPrimary} ${canResolve ? '' : 'cursor-not-allowed opacity-45'}`}
                >
                  {canResolve ? 'Resolve, Log Notes & Hand Back to AI' : <Lock size={10} />}
                </button>
              </div>
            </div>
          ))}

          {tickets.length === 0 && (
            <div className={`rounded-2xl px-3 py-6 text-center text-[11px] font-semibold ${skin.panel} ${skin.muted}`}>
              No handoffs visible for your department.
            </div>
          )}
        </div>

        {notice && (
          <div data-testid="handoff-notice" className="mt-2 rounded-xl bg-[#059669]/12 px-3 py-2 text-center text-[10px] font-bold text-[#059669]">
            {notice}
          </div>
        )}
      </section>

      {resolving && (
        <Sheet title="Resolve & Hand Back to AI" testId="handoff-resolve-drawer" onClose={() => setResolving(null)}>
          <div className="rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-3 text-[11px] font-semibold leading-relaxed text-[#0B2545]/75">
            {resolving.summary}
          </div>
          <label className="mt-2.5 block">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
              Resolution notes
            </span>
            <textarea
              data-testid="handoff-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="What did you do? What should the AI follow up on?"
              className="mt-1 w-full rounded-xl border border-[#0B2545]/12 bg-white px-3 py-2 text-[12px] font-semibold text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
            />
          </label>
          <button
            type="button"
            data-testid="handoff-confirm-resolve"
            onClick={() => {
              const text = note.trim() || 'Resolved by staff — handed back to AI.';
              gateway.resolveHandoffTicket(resolving.id, text);
              setResolving(null);
              setNotice('Case resolved, notes logged, and handed back to AI.');
            }}
            className="mt-2.5 w-full rounded-full bg-[#059669] py-3 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(5,150,105,0.35)]"
          >
            Confirm &amp; Hand Back to AI
          </button>
        </Sheet>
      )}
    </>
  );
}
