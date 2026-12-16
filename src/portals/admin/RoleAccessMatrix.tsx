/**
 * Role Access Matrix — grant/revoke staff AI permissions live.
 * Every change routes through apiGateway.setUserPermission
 * (requires `manage_staff_access` — Super Admin only) and is
 * reflected instantly in every portal.
 */

import { Lock, ShieldCheck, UserCog } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import { Switch } from '@/shell/ui';
import type { Permission, Theme } from '@/types/ecosystem';

const MANAGED_PERMISSIONS: ReadonlyArray<{ action: Permission; label: string }> = [
  { action: 'view_financials', label: 'View financials' },
  { action: 'edit_ai_skills', label: 'Edit AI skills' },
  { action: 'whisper_to_ai', label: 'Whisper to AI' },
  { action: 'warm_transfer', label: 'Warm transfer' },
];

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  senior_manager: 'Sr. Manager',
  work_permit_b2b: 'B2B Officer',
  visa_consultant: 'Visa Consultant',
};

export function RoleAccessMatrix({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const canManage = gateway.can('manage_staff_access');

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
          <UserCog size={16} className="text-[#006CE4]" /> Role Access Matrix
        </h2>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold ${canManage ? skin.chipGreen : skin.chipCoral}`}>
          {canManage ? <ShieldCheck size={10} /> : <Lock size={10} />}
          {canManage ? 'Live editing' : 'Read-only for your role'}
        </span>
      </div>
      <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
        Grant or revoke AI permissions per staff member — applied instantly across all portals.
      </p>

      <div className="mt-2.5 space-y-2">
        {state.users.map((user) => {
          const effective = gateway.getUserPermissions(user.id);
          return (
            <div key={user.id} data-testid="role-matrix-row" className={`px-2.5 py-2 ${skin.panel}`}>
              <div className="flex items-center gap-2">
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[9px] font-extrabold text-white"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {user.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[11px] font-bold ${skin.heading}`}>{user.fullName}</div>
                  <div className={`text-[8.5px] font-semibold ${skin.muted}`}>{ROLE_LABELS[user.role]}</div>
                </div>
              </div>
              <div className="mt-1.5 space-y-1">
                {MANAGED_PERMISSIONS.map(({ action, label }) => (
                  <div key={action} className="flex items-center justify-between gap-2">
                    <span className={`text-[9.5px] font-semibold ${skin.body}`}>{label}</span>
                    <Switch
                      checked={effective.includes(action)}
                      disabled={!canManage}
                      label={`${label} for ${user.fullName}`}
                      testId={`perm-toggle-${user.id}-${action}`}
                      onChange={(next) => gateway.setUserPermission(user.id, action, next)}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
