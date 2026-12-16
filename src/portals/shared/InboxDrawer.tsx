/**
 * InboxDrawer — WhatsApp-style omnichannel inbox (Module C) shared by
 * /cockpit and /admin. Attachment messages can be synced into the
 * applicant's vault, which immediately triggers AI fraud screening.
 * Rendered in a portal above the shell to escape stacked context caps.
 */

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ApiGateway } from '@/services/apiGateway';
import type { InboxMessage, InboxThread } from '@/types/ecosystem';

interface Props {
  gateway: ApiGateway;
  open: boolean;
  onClose: () => void;
}

export default function InboxDrawer({ gateway, open, onClose }: Props) {
  const [, bump] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const refresh = () => bump((n) => n + 1);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const threads = gateway.getState().inboxThreads;
  const active: InboxThread | undefined = threads.find((t) => t.id === activeId) ?? threads[0];

  return createPortal(
    <div className="fixed inset-0 z-[220] flex justify-end" data-testid="inbox-drawer" role="dialog" aria-modal="true" aria-label="WhatsApp inbox">
      <button type="button" aria-label="Close inbox" className="absolute inset-0 bg-black/55" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[420px] flex-col border-l border-white/12 bg-[#0B1120] shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="text-[15px] font-semibold text-white">WhatsApp Inbox</h2>
            <p className="text-[11px] text-white/55">{threads.reduce((n, t) => n + t.unread, 0)} unread · omnichannel</p>
          </div>
          <button type="button" data-testid="inbox-close" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-white/80 hover:bg-white/10">
            ✕
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          <div className="w-[132px] shrink-0 space-y-1 overflow-y-auto border-r border-white/10 p-2">
            {threads.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`inbox-thread-${t.id}`}
                onClick={() => setActiveId(t.id)}
                className={`w-full rounded-xl px-2.5 py-2 text-left ${active?.id === t.id ? 'bg-[#7C5CFF]/20' : 'hover:bg-white/8'}`}
              >
                <p className="truncate text-[11.5px] font-semibold text-white">{t.clientName}</p>
                <p className="truncate text-[9.5px] text-white/50">{gateway.phoneForActiveRole(t.clientPhone)}</p>
                {t.unread > 0 && <span className="mt-1 inline-block rounded-full bg-emerald-500 px-1.5 text-[9px] font-bold text-white">{t.unread}</span>}
              </button>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {active?.messages.map((m: InboxMessage) => (
                <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed ${m.direction === 'in' ? 'bg-white/10 text-white/85' : 'ml-auto bg-[#7C5CFF]/25 text-white'}`} data-testid={`inbox-msg-${m.id}`}>
                  <p className="text-[9.5px] text-white/50">{m.from} · {new Date(m.at).toLocaleTimeString()}</p>
                  <p className="mt-0.5">{m.text}</p>
                  {m.attachmentKind && (
                    <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-white/12 bg-white/8 px-2 py-1.5">
                      <span className="text-[14px]">📎</span>
                      <span className="flex-1 truncate text-[10.5px] text-white/75">{m.attachmentKind.replace('_', ' ')}</span>
                      <button
                        type="button"
                        data-testid={`inbox-sync-${m.id}`}
                        disabled={m.syncedToVault}
                        onClick={() => {
                          gateway.syncInboxMessageToVault(active.id, m.id);
                          refresh();
                        }}
                        className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${m.syncedToVault ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : 'border-white/20 bg-white/10 text-white hover:bg-white/18'}`}
                      >
                        {m.syncedToVault ? 'Synced ✓' : 'Sync to file'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 p-2.5">
              <div className="flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-2">
                <input placeholder="Type a reply…" data-testid="inbox-reply-input" className="h-8 flex-1 bg-transparent text-[13px] text-white placeholder:text-white/40 outline-none" />
                <button type="button" data-testid="inbox-send" className="rounded-full bg-[#7C5CFF] px-3 py-1.5 text-[11px] font-semibold text-white">Send</button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
