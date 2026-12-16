/**
 * API & SIP Gateway — Super Admin exclusive (`view_api_gateway`).
 * Ready-to-wire configuration rows + simulated connection health
 * checks for every vendor in the stack.
 */

import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, RefreshCw, Server } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { FIXTURE_GATEWAY_SERVICES } from '@/data/fixtures';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';

type HealthState = Record<string, { status: 'checking' | 'ok'; latencyMs: number }>;

export function GatewayTab({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const skin = glassSkin(theme);
  const canView = gateway.can('view_api_gateway');
  const [health, setHealth] = useState<HealthState>({});

  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    for (const [id, entry] of Object.entries(health)) {
      if (entry.status === 'checking') {
        const timer = setTimeout(() => {
          setHealth((prev) => ({
            ...prev,
            [id]: { status: 'ok', latencyMs: 80 + ((id.length * 37) % 180) },
          }));
        }, 650);
        timers.push(timer);
      }
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [health]);

  if (!canView) {
    return (
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
          <Server size={16} className="text-[#0B2545]" /> Production Backend &amp; API Gateway
        </h2>
        <div className={`mt-2 flex items-center gap-2 rounded-2xl px-3 py-4 text-[11px] font-semibold ${skin.panel} ${skin.muted}`}>
          <Lock size={14} />
          This tab is Super Admin exclusive (<code>view_api_gateway</code>).
        </div>
      </section>
    );
  }

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
        <Server size={16} className="text-[#006CE4]" /> Production Backend &amp; API Gateway
      </h2>
      <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
        Ready-to-wire configuration &amp; connection health testers. Values stay server-side — only
        presence is shown.
      </p>

      <div className="mt-2.5 space-y-2">
        {FIXTURE_GATEWAY_SERVICES.map((service) => {
          const entry = health[service.id];
          return (
            <div key={service.id} data-testid="gateway-row" className={`px-3 py-2.5 ${skin.panel}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className={`truncate text-[11.5px] font-bold ${skin.heading}`}>{service.name}</div>
                  <div className={`mt-0.5 flex items-center gap-1 text-[8.5px] font-semibold ${skin.muted}`}>
                    <span className={`rounded-full px-1.5 py-0.5 font-bold ${service.category === 'Payments' ? skin.chipCoral : skin.chipNavy}`}>
                      {service.category}
                    </span>
                    <span className={`rounded-full px-1.5 py-0.5 font-bold ${service.status === 'schema_ready' ? skin.chipGreen : skin.chipCoral}`}>
                      {service.status === 'schema_ready' ? 'schema + RLS ready' : 'stubbed'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`health-check-${service.id}`}
                  onClick={() =>
                    setHealth((prev) => ({
                      ...prev,
                      [service.id]: { status: 'checking', latencyMs: 0 },
                    }))
                  }
                  className={`flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[9px] font-bold ${skin.btnPrimary}`}
                >
                  {entry?.status === 'ok' ? <CheckCircle2 size={11} /> : <RefreshCw size={11} className={entry?.status === 'checking' ? 'animate-spin' : ''} />}
                  {entry?.status === 'checking' ? 'Testing…' : entry?.status === 'ok' ? `Healthy · ${entry.latencyMs}ms` : 'Run Health Check'}
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {service.envVars.map((envVar) => (
                  <code
                    key={envVar}
                    className={`rounded-md px-1.5 py-0.5 text-[8px] font-bold ${skin.isDark ? 'bg-white/10 text-white/70' : 'bg-[#0B2545]/8 text-[#0B2545]/65'}`}
                  >
                    {envVar}=••••••••
                  </code>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`mt-2.5 rounded-2xl px-3 py-2 text-[9px] font-semibold leading-relaxed ${skin.panel} ${skin.muted}`}>
        Health checks are simulated in this environment. Wire the FastAPI gateway to run real probes —
        see <code>supabase/migrations/</code> for the RLS-enforced schema and{' '}
        <code>src/services/apiGateway.ts</code> for the swap points.
      </div>
    </section>
  );
}
