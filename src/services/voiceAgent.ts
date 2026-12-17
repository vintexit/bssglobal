/**
 * Live voice-agent client — talks to the orchestrator's Groq brain.
 *
 *   speech  -> POST /voice-swarm/transcribe  (Whisper)
 *   think   -> POST /voice-swarm/chat        (gpt-oss)
 *   speak   -> POST /voice-swarm/speak       (Orpheus, optional)
 *
 * Every call degrades gracefully: if the backend or a provider is down the
 * drawer keeps working with the offline fixture replies and the browser
 * voice, so a demo never dead-ends.
 */

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const API_BASE_URL = (ENV.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const API_TOKEN = ENV.VITE_API_TOKEN ?? '';

/** Drawer agent id -> swarm agent id. */
const AGENT_IDS: Record<string, string> = {
  sara: 'agt-sara',
  rafi: 'agt-rafi',
  tania: 'agt-tania',
};

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  return API_TOKEN ? { ...extra, Authorization: `Bearer ${API_TOKEN}` } : extra;
}

export function voiceAgentConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

export async function askAgent(
  agentKey: string,
  message: string,
  history: ChatTurn[],
): Promise<{ reply: string; provider: string } | null> {
  if (!API_BASE_URL) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/voice-swarm/chat`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        agentId: AGENT_IDS[agentKey] ?? 'agt-sara',
        message,
        history,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { reply?: string; provider?: string };
    if (!data.reply) return null;
    return { reply: data.reply, provider: data.provider ?? 'groq' };
  } catch {
    return null;
  }
}

export async function transcribeClip(blob: Blob): Promise<string> {
  if (!API_BASE_URL) return '';
  const form = new FormData();
  form.append('file', blob, 'clip.webm');
  try {
    const res = await fetch(`${API_BASE_URL}/voice-swarm/transcribe`, {
      method: 'POST',
      headers: headers(),
      body: form,
    });
    if (!res.ok) return '';
    const data = (await res.json()) as { text?: string };
    return (data.text ?? '').trim();
  } catch {
    return '';
  }
}

let currentAudio: HTMLAudioElement | null = null;

/** Speak a reply. Neural voice first, browser voice as the fallback. */
export async function speakReply(text: string, langHint: 'bn' | 'en' = 'en'): Promise<void> {
  if (!text.trim()) return;
  stopSpeaking();
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/voice-swarm/speak`, {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const audio = new Audio(URL.createObjectURL(await res.blob()));
        currentAudio = audio;
        await audio.play();
        return;
      }
    } catch {
      /* fall through to the browser voice */
    }
  }
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!synth) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langHint === 'bn' ? 'bn-BD' : 'en-US';
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
}

/** Rough Bangla detector so the browser voice picks a sensible locale. */
export function detectLanguage(text: string): 'bn' | 'en' {
  return /[\u0980-\u09FF]/.test(text) ? 'bn' : 'en';
}
