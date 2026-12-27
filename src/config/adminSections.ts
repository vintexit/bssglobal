/**
 * The admin portal is ONE place that also holds the cockpit (live calls,
 * hand-offs, e-Visa bot, skill studio, office desk). Every section below is its
 * own page with its own URL (/admin/<id>), and this list is the only place that
 * decides what exists: the nav, the overview grid and the router all read it.
 *
 * Add a section here and it appears everywhere. No other file to edit.
 */

import {
  BadgeCheck,
  Bot,
  Briefcase,
  Building2,
  CalendarClock,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  PhoneCall,
  ReceiptText,
  Server,
  ShieldCheck,
  UserRound,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type AdminGroup = 'Operations' | 'Clients & calls' | 'Money' | 'Team & security' | 'AI';

export interface AdminSection {
  id: string;
  label: string;
  short: string;
  blurb: string;
  icon: LucideIcon;
  group: AdminGroup;
}

export const ADMIN_GROUPS: readonly AdminGroup[] = [
  'Operations',
  'Clients & calls',
  'Money',
  'Team & security',
  'AI',
];

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { id: 'dashboard', label: 'Revenue & destinations', short: 'Dash', blurb: 'Revenue by period with net margin, and which countries are live on the public site.', icon: LayoutDashboard, group: 'Operations' },
  { id: 'clients', label: 'Clients & history', short: 'Clients', blurb: 'Every client order with its applicant details, price and full history.', icon: Users, group: 'Operations' },
  { id: 'check-desk', label: 'Visa check queue', short: 'Check', blurb: 'Every uploaded visa waiting for the agent, the official record and the result.', icon: FileCheck2, group: 'Operations' },
  { id: 'files', label: 'Files & document vault', short: 'Files', blurb: 'File lifecycle with SLA alerts, plus every document a client uploaded.', icon: FolderOpen, group: 'Operations' },
  { id: 'desk', label: 'Office desk', short: 'Desk', blurb: 'Walk-ins, appointments and the tasks sitting at the desk today.', icon: Building2, group: 'Operations' },
  { id: 'calls', label: 'Live calls', short: 'Calls', blurb: 'Inbound and outbound calls with transcripts, whisper and warm transfer.', icon: PhoneCall, group: 'Clients & calls' },
  { id: 'handoffs', label: 'Handoffs', short: 'Handoff', blurb: 'Tickets the AI agents escalated to a human, and their SLA.', icon: ListChecks, group: 'Clients & calls' },
  { id: 'evisa', label: 'e-Visa bot', short: 'e-Visa', blurb: 'Bot sessions running on official portals, step by step.', icon: Bot, group: 'Clients & calls' },
  { id: 'installments', label: 'Installments', short: 'Money', blurb: 'The 30 / 40 / 30 milestones: what is paid, what is due, who to remind.', icon: ReceiptText, group: 'Money' },
  { id: 'b2b', label: 'B2B employers', short: 'B2B', blurb: 'Quotas, demand letters, candidate batches and commission balances.', icon: Briefcase, group: 'Money' },
  { id: 'radar', label: 'Renewal radar', short: 'Radar', blurb: 'Visas and permits expiring soon, sorted by days left.', icon: CalendarClock, group: 'Money' },
  { id: 'staff', label: 'Staff & access', short: 'Staff', blurb: 'Attendance radar and exactly what each person may do.', icon: Users, group: 'Team & security' },
  { id: 'account', label: 'My account', short: 'Account', blurb: 'Your staff profile, email, password and where you are signed in.', icon: UserRound, group: 'Team & security' },
  { id: 'audit', label: 'Audit log', short: 'Audit', blurb: 'Every sensitive action, with who did it and when.', icon: ShieldCheck, group: 'Team & security' },
  { id: 'ai-brain', label: 'AI brain', short: 'Brain', blurb: 'Master Brain hotline, the founder autopilot and its kill switch.', icon: Sparkles, group: 'AI' },
  { id: 'studio', label: 'Skill studio', short: 'Studio', blurb: 'The skills the agents may use, with their prompts and tools.', icon: Wand2, group: 'AI' },
  { id: 'gateway', label: 'API & SIP', short: 'Gateway', blurb: 'Telephony, providers and the keys currently in use.', icon: Server, group: 'AI' },
];

export const ADMIN_SECTION_IDS: readonly string[] = ADMIN_SECTIONS.map((s) => s.id);

export function isAdminSection(id: string | null | undefined): id is string {
  return !!id && ADMIN_SECTION_IDS.includes(id);
}

export function adminSection(id: string | null | undefined): AdminSection | null {
  return ADMIN_SECTIONS.find((s) => s.id === id) ?? null;
}

/** Bottom bar: five destinations. Everything else lives on the overview page. */
export const ADMIN_NAV: ReadonlyArray<{ id: string; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Home', icon: BadgeCheck },
  { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
  { id: 'check-desk', label: 'Check', icon: FileCheck2 },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'calls', label: 'Calls', icon: PhoneCall },
];
