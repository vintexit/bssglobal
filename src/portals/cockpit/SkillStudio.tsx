/**
 * Skill Studio — no-code AI training. Manage SARA, RAFI, TANIA and
 * the Founder Twin; configure brains in a role-gated modal
 * (`edit_ai_skills`), edit tone/languages, sync Country Visa Laws.
 */

import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Languages,
  Lock,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type {
  AgentSkillId,
  AiVoiceAgent,
  ConversationTone,
  Theme,
  VoiceLanguage,
} from '@/types/ecosystem';

const SKILL_CATALOG: ReadonlyArray<{ id: AgentSkillId; label: string }> = [
  { id: 'instant_quoter', label: 'Instant Visa & Flight Quoter' },
  { id: 'whatsapp_payment_link', label: 'WhatsApp Payment Link Sender' },
  { id: 'auto_fulfillment_trigger', label: 'Auto-Fulfillment Trigger' },
  { id: 'work_permit_b2b_initiator', label: 'Conditional Work Permit B2B Initiator' },
  { id: 'office_qr_booker', label: 'Office QR Appointment Booker' },
  { id: 'smart_human_escalation', label: 'Smart Human Escalation' },
];

const LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  bangla: 'বাংলা',
  english: 'English',
  arabic: 'العربية',
  hindi: 'हिन्दी',
};

const TONES: readonly ConversationTone[] = ['warm', 'formal', 'concise', 'empathetic'];

export function SkillStudio({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const canEdit = gateway.can('edit_ai_skills');
  const canSync = gateway.can('sync_visa_laws');

  const [configAgent, setConfigAgent] = useState<AiVoiceAgent | null>(null);
  const [draftSkills, setDraftSkills] = useState<AgentSkillId[]>([]);
  const [draftLanguages, setDraftLanguages] = useState<VoiceLanguage[]>([]);
  const [draftTone, setDraftTone] = useState<ConversationTone>('warm');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const openConfig = (agent: AiVoiceAgent) => {
    setConfigAgent(agent);
    setDraftSkills([...agent.enabledSkills]);
    setDraftLanguages([...agent.languages]);
    setDraftTone(agent.tone);
  };

  return (
    <>
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
              <Wand2 size={16} className="text-[#F97316]" /> AI Voice Agent Skill &amp; Brain Studio
            </h2>
            <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
              No-code training · plug-and-play skills · multilingual tones
            </p>
          </div>
          <button
            type="button"
            data-testid="edit-ai-skills"
            disabled={!canEdit}
            onClick={() => openConfig(state.voiceAgents[0] ?? null)}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold ${canEdit ? skin.btnPrimary : `cursor-not-allowed rounded-full border ${skin.isDark ? 'border-white/15 bg-white/5 text-white/35' : 'border-[#0B2545]/12 bg-[#0B2545]/6 text-[#0B2545]/35'}`}`}
          >
            {canEdit ? <Sparkles size={12} /> : <Lock size={12} />}
            {canEdit ? '+ Add Skill / Configure Brain' : 'Editing locked for your role'}
          </button>
        </div>

        <div className="mt-2.5 space-y-2">
          {state.voiceAgents.map((agent) => (
            <div key={agent.id} data-testid="agent-card" className={`px-3 py-2.5 ${skin.panel}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className={`flex items-center gap-1.5 text-[12px] font-extrabold ${skin.heading}`}>
                    {agent.codename}
                    <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold ${agent.status === 'live' ? skin.chipGreen : skin.chipCoral}`}>
                      {agent.status}
                    </span>
                  </div>
                  <div className={`truncate text-[9.5px] font-semibold ${skin.muted}`}>{agent.specialty}</div>
                </div>
                <button
                  type="button"
                  data-testid={`configure-agent-${agent.id}`}
                  disabled={!canEdit}
                  onClick={() => openConfig(agent)}
                  className={`shrink-0 px-2.5 py-1.5 text-[9px] font-bold ${skin.btnGhost} ${canEdit ? '' : 'cursor-not-allowed opacity-45'}`}
                >
                  Configure Brain
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {agent.enabledSkills.map((skillId) => (
                  <span key={skillId} className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold ${skin.chipNavy}`}>
                    {SKILL_CATALOG.find((s) => s.id === skillId)?.label ?? skillId}
                  </span>
                ))}
              </div>
              <div className={`mt-1 flex items-center gap-1 text-[8.5px] font-semibold ${skin.muted}`}>
                <Languages size={9} />
                {agent.languages.map((lang) => LANGUAGE_LABELS[lang]).join(' · ')} · tone: {agent.tone}
              </div>
            </div>
          ))}
        </div>

        <div className={`mt-2.5 flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${skin.panel}`}>
          <div>
            <div className={`text-[10px] font-bold ${skin.heading}`}>Country Visa Laws &amp; Fees</div>
            <div className={`text-[8.5px] font-semibold ${skin.muted}`}>
              {state.visaLawsSyncedAt
                ? `Last synced ${new Date(state.visaLawsSyncedAt).toLocaleTimeString()}`
                : 'Not synced in this session'}
            </div>
          </div>
          <button
            type="button"
            data-testid="sync-visa-laws"
            disabled={!canSync}
            onClick={() => {
              const at = gateway.syncVisaLaws();
              setNotice(`Country visa laws & fees synced at ${new Date(at).toLocaleTimeString()}.`);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[9.5px] font-bold ${skin.btnPrimary} ${canSync ? '' : 'cursor-not-allowed opacity-45'}`}
          >
            <RefreshCw size={11} /> Sync Updated Laws
          </button>
        </div>

        {notice && (
          <div data-testid="studio-notice" className="mt-2 rounded-xl bg-[#059669]/12 px-3 py-2 text-center text-[10px] font-bold text-[#059669]">
            {notice}
          </div>
        )}
      </section>

      {/* Configure Brain Modal */}
      {configAgent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/45 p-3 backdrop-blur-[2px]"
          data-testid="overlay-scrim"
          role="presentation"
          onClick={() => setConfigAgent(null)}
        >
          <div
            role="dialog"
            aria-label={`Configure ${configAgent.codename}`}
            data-testid="skill-config-modal"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[84dvh] w-full max-w-[430px] overflow-y-auto rounded-3xl border border-white/70 bg-white p-4 shadow-[0_24px_64px_rgba(11,37,69,0.4)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-extrabold text-[#0B2545]">
                Configure Brain — {configAgent.codename}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setConfigAgent(null)}
                className="grid h-8 w-8 place-items-center rounded-full border border-[#0B2545]/12 bg-[#F4F7FB] text-[#0B2545]"
              >
                <X size={15} strokeWidth={2.6} />
              </button>
            </div>

            <div className="mt-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Plug-and-Play Skills
              </div>
              <div className="mt-1.5 space-y-1">
                {SKILL_CATALOG.map((skill) => {
                  const active = draftSkills.includes(skill.id);
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      data-testid={`skill-toggle-${skill.id}`}
                      onClick={() =>
                        setDraftSkills((prev) =>
                          active ? prev.filter((id) => id !== skill.id) : [...prev, skill.id],
                        )
                      }
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-bold ${
                        active
                          ? 'border-[#059669]/40 bg-[#059669]/10 text-[#059669]'
                          : 'border-[#0B2545]/12 bg-white text-[#0B2545]/65'
                      }`}
                    >
                      {skill.label}
                      <span
                        className={`grid h-4.5 w-4.5 place-items-center rounded-full border-2 ${
                          active ? 'border-[#059669] bg-[#059669] text-white' : 'border-[#0B2545]/20'
                        }`}
                      >
                        {active && <Check size={9} strokeWidth={3.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">Languages</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(Object.keys(LANGUAGE_LABELS) as VoiceLanguage[]).map((lang) => {
                  const active = draftLanguages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      data-testid={`language-toggle-${lang}`}
                      onClick={() =>
                        setDraftLanguages((prev) =>
                          active ? prev.filter((id) => id !== lang) : [...prev, lang],
                        )
                      }
                      className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${
                        active
                          ? 'bg-[#006CE4] text-white'
                          : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/65'
                      }`}
                    >
                      {LANGUAGE_LABELS[lang]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Conversational Tone
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    data-testid={`tone-option-${tone}`}
                    onClick={() => setDraftTone(tone)}
                    className={`rounded-xl border px-2 py-1.5 text-[9.5px] font-bold capitalize ${
                      draftTone === tone
                        ? 'border-[#006CE4] bg-[#006CE4]/10 text-[#006CE4]'
                        : 'border-[#0B2545]/12 bg-white text-[#0B2545]/65'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              data-testid="skill-save"
              onClick={() => {
                gateway.updateVoiceAgent(configAgent.id, {
                  enabledSkills: draftSkills,
                  languages: draftLanguages,
                  tone: draftTone,
                });
                setNotice(`${configAgent.codename} brain updated — new skills are live.`);
                setConfigAgent(null);
              }}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#006CE4] py-3 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
            >
              <BadgeCheck size={14} /> Save Brain Configuration
            </button>
          </div>
        </div>
      )}
    </>
  );
}
