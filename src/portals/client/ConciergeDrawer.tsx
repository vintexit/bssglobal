/**
 * Floating AI Travel & Visa Concierge — live chat + simulated voice
 * call drawer with Sara (Europe/UK) and Rafi (Work & Employment).
 * All language is consumer-facing (privacy rule).
 */

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Mic, PhoneCall, PhoneOff, Send, Sparkles } from 'lucide-react';
import { FIXTURE_CONCIERGE_REPLIES } from '@/data/fixtures';
import { Sheet } from '@/shell/ui';

interface ChatMessage {
  from: 'user' | 'agent';
  text: string;
}

const AGENTS = [
  { id: 'sara', name: 'Sara', specialty: 'Europe & UK visas', emoji: '🇪🇺' },
  { id: 'rafi', name: 'Rafi', specialty: 'Work & Employment', emoji: '💼' },
] as const;

const GREETINGS: Record<string, string> = {
  sara: 'Hi! I am Sara, your Europe & UK travel concierge. Ask me anything about visas, flights or hotels.',
  rafi: 'Hello! I am Rafi, your Work & Employment specialist. I handle employer offers, work permits and relocation end-to-end.',
};

function replyFor(message: string): string {
  const lower = message.toLowerCase();
  for (const entry of FIXTURE_CONCIERGE_REPLIES) {
    if (entry.match.some((keyword) => lower.includes(keyword))) return entry.reply;
  }
  return 'Great question — I am pulling that together now. Meanwhile, you can tap any destination card to see transparent, all-inclusive pricing.';
}

export function ConciergeDrawer({ onClose }: { onClose: () => void }) {
  const [agentId, setAgentId] = useState<'sara' | 'rafi'>('sara');
  const [messages, setMessages] = useState<ChatMessage[]>([{ from: 'agent', text: GREETINGS.sara! }]);
  const [draft, setDraft] = useState('');
  const [inCall, setInCall] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const agent = AGENTS.find((a) => a.id === agentId)!;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, inCall]);

  useEffect(() => {
    if (!inCall) return;
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  const switchAgent = (id: 'sara' | 'rafi') => {
    setAgentId(id);
    setMessages([{ from: 'agent', text: GREETINGS[id]! }]);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setMessages((prev) => [...prev, { from: 'user', text }]);
    setTimeout(() => {
      setMessages((prev) => [...prev, { from: 'agent', text: replyFor(text) }]);
    }, 650);
  };

  return (
    <Sheet title={`AI Concierge — ${agent.emoji} ${agent.name}`} testId="concierge-drawer" onClose={onClose}>
      <div className="mb-2 flex gap-1.5">
        {AGENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            data-testid={`concierge-agent-${a.id}`}
            onClick={() => switchAgent(a.id)}
            className={`flex-1 rounded-xl border px-2.5 py-1.5 text-left ${
              a.id === agentId
                ? 'border-[#006CE4]/40 bg-[#006CE4]/10'
                : 'border-[#0B2545]/10 bg-white'
            }`}
          >
            <div className="text-[11px] font-bold text-[#0B2545]">
              {a.emoji} {a.name}
            </div>
            <div className="text-[8.5px] font-semibold text-[#0B2545]/55">{a.specialty}</div>
          </button>
        ))}
      </div>

      {inCall ? (
        <div data-testid="concierge-call" className="rounded-2xl border border-[#0B2545]/10 bg-[#0B2545] p-4 text-center">
          <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#006CE4] text-white">
            <PhoneCall size={26} />
            <span className="bss-pulse-ring absolute inset-0 rounded-full border-2 border-[#006CE4]" />
          </div>
          <div className="mt-2 text-[13px] font-extrabold text-white">
            {agent.name} · {agent.specialty}
          </div>
          <div className="text-[11px] font-semibold tabular-nums text-white/70">
            {String(Math.floor(callSeconds / 60)).padStart(2, '0')}:{String(callSeconds % 60).padStart(2, '0')} ·
            simulated voice call
          </div>
          <div className="mx-auto mt-3 flex h-10 items-end justify-center gap-1">
            {Array.from({ length: 18 }).map((_, i) => (
              <span
                key={i}
                className="bss-wave-bar w-1.5 rounded-full bg-[#7FB7FF]"
                style={{ height: '100%', animationDelay: `${(i % 7) * 0.12}s` }}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-white/10 text-white"
              aria-label="Mute"
            >
              <Mic size={16} />
            </button>
            <button
              type="button"
              data-testid="concierge-end-call"
              onClick={() => {
                setInCall(false);
                setCallSeconds(0);
                setMessages((prev) => [
                  ...prev,
                  { from: 'agent', text: 'Call ended — a summary has been added to your file. Anything else I can arrange?' },
                ]);
              }}
              className="flex items-center gap-1.5 rounded-full bg-[#F97316] px-4 py-2.5 text-[12px] font-bold text-white"
            >
              <PhoneOff size={15} /> End Call
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            ref={listRef}
            data-testid="concierge-thread"
            className="max-h-[38dvh] min-h-[180px] space-y-2 overflow-y-auto rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-2.5"
          >
            {messages.map((message, index) => (
              <div
                key={`${message.from}-${index}`}
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11.5px] font-semibold leading-relaxed ${
                  message.from === 'user'
                    ? 'ml-auto rounded-br-md bg-[#006CE4] text-white'
                    : 'rounded-bl-md bg-white text-[#0B2545]'
                }`}
              >
                {message.text}
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <input
              data-testid="concierge-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') send();
              }}
              placeholder={`Ask ${agent.name} anything…`}
              className="flex-1 rounded-full border border-[#0B2545]/12 bg-white px-3.5 py-2.5 text-[13px] font-semibold text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
            />
            <button
              type="button"
              data-testid="concierge-send"
              onClick={send}
              aria-label="Send message"
              className="grid h-10 w-10 place-items-center rounded-full bg-[#006CE4] text-white"
            >
              <Send size={15} />
            </button>
            <button
              type="button"
              data-testid="concierge-call"
              onClick={() => setInCall(true)}
              aria-label={`Call ${agent.name}`}
              className="grid h-10 w-10 place-items-center rounded-full bg-[#059669] text-white"
            >
              <PhoneCall size={15} />
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1 text-[9px] font-semibold text-[#0B2545]/45">
            <Sparkles size={10} className="text-[#F97316]" />
            Your concierge is AI-powered and available 24/7 · <MessageCircle size={9} /> human handoff on request
          </div>
        </>
      )}
    </Sheet>
  );
}
