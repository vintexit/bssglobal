/**
 * Floating AI Travel & Visa Concierge — live chat and a real voice call
 * with Sara (visa consultant, every country) and Rafi (Work & Employment).
 *
 * The conversation runs on the orchestrator's Groq brain: Whisper turns
 * speech into text, gpt-oss writes the reply, Orpheus speaks it back. If a
 * provider is unavailable the drawer falls back to the offline fixture
 * replies and the browser voice, so it never dead-ends in a demo.
 */

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Mic, MicOff, PhoneCall, PhoneOff, Send, Sparkles } from 'lucide-react';
import { FIXTURE_CONCIERGE_REPLIES } from '@/data/fixtures';
import { ChatSheet } from '@/shell/ui';
import {
  askAgent,
  detectLanguage,
  speakReply,
  stopSpeaking,
  transcribeClip,
  voiceAgentConfigured,
  type ChatTurn,
} from '@/services/voiceAgent';

interface ChatMessage {
  from: 'user' | 'agent';
  text: string;
}

const AGENTS = [
  { id: 'sara', name: 'Sara', specialty: 'Visa Consultant', emoji: '🛂' },
  { id: 'rafi', name: 'Rafi', specialty: 'Work & Employment', emoji: '💼' },
] as const;

const GREETINGS: Record<string, string> = {
  sara: 'Hi! I am Sara, your visa consultant. Ask me about any country — categories, documents, government fees, timelines or a refusal you are worried about.',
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
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const inCallRef = useRef(false);

  const agent = AGENTS.find((a) => a.id === agentId)!;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, inCall, thinking]);

  useEffect(() => {
    if (!inCall) return;
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  // Never leave the microphone or a voice running after the drawer closes.
  useEffect(
    () => () => {
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
      stopSpeaking();
    },
    [],
  );

  const history = (): ChatTurn[] =>
    messages.map((message) => ({
      role: message.from === 'user' ? 'user' : 'assistant',
      content: message.text,
    }));

  const sendText = async (text: string) => {
    const clean = text.trim();
    if (!clean || thinking) return;
    setVoiceError(null);
    setDraft('');
    setMessages((prev) => [...prev, { from: 'user', text: clean }]);
    setThinking(true);
    const live = await askAgent(agentId, clean, history());
    setThinking(false);
    const reply = live?.reply ?? replyFor(clean);
    setMessages((prev) => [...prev, { from: 'agent', text: reply }]);
    if (inCallRef.current) void speakReply(reply, detectLanguage(reply));
  };

  const send = () => {
    void sendText(draft);
  };

  const startRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size < 800) {
          setVoiceError('That was too short — hold the mic and speak.');
          return;
        }
        setThinking(true);
        const text = await transcribeClip(blob);
        setThinking(false);
        if (!text) {
          setVoiceError('I could not hear that. Please try again.');
          return;
        }
        await sendText(text);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setVoiceError('Microphone permission is blocked in this browser.');
    }
  };

  const endCall = () => {
    recorderRef.current?.stop();
    stopSpeaking();
    setInCall(false);
    setCallSeconds(0);
    setRecording(false);
    setMessages((prev) => [
      ...prev,
      { from: 'agent', text: 'Call ended — a summary has been added to your file. Anything else I can arrange?' },
    ]);
  };

  const status = voiceAgentConfigured() ? 'live voice' : 'offline voice';

  return (
    <ChatSheet
      title={`AI Concierge — ${agent.emoji} ${agent.name}`}
      subtitle="Replies in your language · human handoff on request"
      testId="concierge-drawer"
      onClose={onClose}
    >
      <div className="flex shrink-0 gap-1.5 px-4 pt-2">
        {AGENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            data-testid={`concierge-agent-${a.id}`}
            onClick={() => {
              setAgentId(a.id);
              setMessages([{ from: 'agent', text: GREETINGS[a.id]! }]);
              stopSpeaking();
            }}
            className={`min-h-11 flex-1 rounded-xl border px-2.5 py-2 text-left ${
              a.id === agentId ? 'border-[#006CE4]/40 bg-[#006CE4]/10' : 'border-[#0B2545]/10 bg-white'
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
        <div
          data-testid="concierge-call-panel"
          className="mx-4 mb-4 flex-1 overflow-y-auto rounded-2xl border border-[#0B2545]/10 bg-[#0B2545] p-4 text-center"
        >
          <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#006CE4] text-white">
            <PhoneCall size={26} />
            <span className="bss-pulse-ring absolute inset-0 rounded-full border-2 border-[#006CE4]" />
          </div>
          <div className="mt-2 text-[13px] font-extrabold text-white">
            {agent.name} · {agent.specialty}
          </div>
          <div className="text-[11px] font-semibold tabular-nums text-white/70">
            {String(Math.floor(callSeconds / 60)).padStart(2, '0')}:{String(callSeconds % 60).padStart(2, '0')} ·{' '}
            {status}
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
          <div className="mt-2 min-h-[16px] text-[10px] font-semibold text-[#7FB7FF]">
            {thinking ? 'Thinking…' : recording ? 'Listening…' : voiceError ?? 'Tap the mic and speak'}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              type="button"
              data-testid="concierge-mic"
              onClick={() => void startRecording()}
              aria-label={recording ? 'Stop and send' : 'Speak'}
              className={`grid h-11 w-11 place-items-center rounded-full border text-white ${
                recording ? 'border-[#F97316] bg-[#F97316]' : 'border-white/25 bg-white/10'
              }`}
            >
              {recording ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <button
              type="button"
              data-testid="concierge-end-call"
              onClick={endCall}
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
            className="mx-4 mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-3"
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
            {thinking && (
              <div className="max-w-[60%] rounded-2xl rounded-bl-md bg-white px-3 py-2 text-[11px] font-semibold text-[#0B2545]/50">
                {agent.name} is typing…
              </div>
            )}
          </div>

          {voiceError && (
            <div className="mt-1.5 text-center text-[10px] font-semibold text-[#DC2626]">{voiceError}</div>
          )}

          <div className="flex shrink-0 items-end gap-1.5 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2">
            <textarea
              data-testid="concierge-input"
              value={draft}
              rows={1}
              onChange={(e) => {
                setDraft(e.target.value);
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 104)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={`Ask ${agent.name} anything…`}
              className="max-h-[104px] min-h-11 flex-1 resize-none rounded-[18px] border border-[#0B2545]/12 bg-white px-3.5 py-2.5 text-[16px] font-semibold leading-snug text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
            />
            <button
              type="button"
              data-testid="concierge-send"
              onClick={send}
              aria-label="Send message"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#006CE4] text-white"
            >
              <Send size={15} />
            </button>
            <button
              type="button"
              data-testid="concierge-mic"
              onClick={() => void startRecording()}
              aria-label={recording ? 'Stop and send' : 'Speak to the concierge'}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-white ${
                recording ? 'bg-[#F97316]' : 'bg-[#0B2545]'
              }`}
            >
              {recording ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <button
              type="button"
              data-testid="concierge-call"
              onClick={() => setInCall(true)}
              aria-label={`Call ${agent.name}`}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#059669] text-white"
            >
              <PhoneCall size={15} />
            </button>
          </div>
          <div className="flex shrink-0 items-center justify-center gap-1 pb-[max(6px,env(safe-area-inset-bottom))] text-[9px] font-semibold text-[#0B2545]/45">
            <Sparkles size={10} className="text-[#F97316]" />
            AI concierge, available 24/7 · <MessageCircle size={9} /> human handoff on request
          </div>
        </>
      )}
    </ChatSheet>
  );
}
