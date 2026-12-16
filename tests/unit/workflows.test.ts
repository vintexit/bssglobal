import { describe, expect, it } from 'vitest';
import { PermissionError, createEcosystem } from '@/services/apiGateway';

describe('Office desk — QR check-in simulator', () => {
  it('checks in a client with the correct pass code', () => {
    const gateway = createEcosystem();
    const consultation = gateway.getState().officeConsultations[0]!;
    expect(consultation.checkedInAt).toBeNull();

    const updated = gateway.checkInConsultation(consultation.id, consultation.qrPass.passCode.toLowerCase());
    expect(updated.checkedInAt).not.toBeNull();
  });

  it('rejects wrong and duplicate check-ins', () => {
    const gateway = createEcosystem();
    const consultation = gateway.getState().officeConsultations[0]!;
    expect(() => gateway.checkInConsultation(consultation.id, 'BSS-QRWRONG')).toThrow(/Invalid QR pass code/);
    gateway.checkInConsultation(consultation.id, consultation.qrPass.passCode);
    expect(() => gateway.checkInConsultation(consultation.id, consultation.qrPass.passCode)).toThrow(
      /already checked in/i,
    );
  });
});

describe('Live call actions (RBAC-gated)', () => {
  it('whisper_to_ai appends a staff line to the live transcript', () => {
    const gateway = createEcosystem();
    gateway.switchRole('senior_manager');
    const call = gateway.whisperToCall('call-001', 'Mention the priority appointment option.');
    expect(call.transcript[call.transcript.length - 1]).toMatchObject({
      speaker: 'staff',
      text: 'Mention the priority appointment option.',
    });
  });

  it('denies whisper for consultants and non-staff actions without the permission', () => {
    const gateway = createEcosystem();
    gateway.switchRole('visa_consultant');
    expect(() => gateway.whisperToCall('call-001', 'hi')).toThrow(PermissionError);
    expect(() => gateway.warmTransferCall('call-001')).toThrow(PermissionError);
  });

  it('warm_transfer moves the call to transferring', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');
    const call = gateway.warmTransferCall('call-002');
    expect(call.status).toBe('transferring');
  });
});

describe('Skill Studio — brain configuration', () => {
  it('updates skills/languages/tone with edit_ai_skills', () => {
    const gateway = createEcosystem();
    gateway.switchRole('senior_manager');
    const updated = gateway.updateVoiceAgent('agt-sara', {
      enabledSkills: ['instant_quoter', 'office_qr_booker'],
      languages: ['bangla', 'english', 'hindi'],
      tone: 'concise',
    });
    expect(updated.enabledSkills).toEqual(['instant_quoter', 'office_qr_booker']);
    expect(updated.languages).toContain('hindi');
    expect(updated.tone).toBe('concise');
    expect(gateway.getState().voiceAgents.find((a) => a.id === 'agt-sara')?.tone).toBe('concise');
  });

  it('locks skill editing and visa-law sync for consultants', () => {
    const gateway = createEcosystem();
    gateway.switchRole('visa_consultant');
    expect(() => gateway.updateVoiceAgent('agt-sara', { tone: 'warm' })).toThrow(PermissionError);
    expect(() => gateway.syncVisaLaws()).toThrow(PermissionError);
    expect(gateway.getState().visaLawsSyncedAt).toBeNull();
  });

  it('syncVisaLaws records a timestamp for managers', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');
    const at = gateway.syncVisaLaws();
    expect(gateway.getState().visaLawsSyncedAt).toBe(at);
  });
});

describe('Role access matrix — live grant/revoke', () => {
  it('super_admin grants and revokes per-user permissions instantly', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');

    // Sadia (visa consultant) has no whisper_to_ai by role
    expect(gateway.getUserPermissions('usr-004')).not.toContain('whisper_to_ai');
    gateway.setUserPermission('usr-004', 'whisper_to_ai', true);
    expect(gateway.getUserPermissions('usr-004')).toContain('whisper_to_ai');

    gateway.setUserPermission('usr-004', 'whisper_to_ai', false);
    expect(gateway.getUserPermissions('usr-004')).not.toContain('whisper_to_ai');
  });

  it('revoking a role-derived permission blocks can() for that user', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');
    gateway.setUserPermission('usr-002', 'edit_ai_skills', false); // Nadia (senior_manager)
    gateway.switchRole('senior_manager');
    expect(gateway.getActiveUser().id).toBe('usr-002');
    expect(gateway.can('edit_ai_skills')).toBe(false);
    expect(() => gateway.updateVoiceAgent('agt-sara', { tone: 'warm' })).toThrow(PermissionError);
  });

  it('non-managers cannot change anyone’s permissions', () => {
    const gateway = createEcosystem();
    gateway.switchRole('work_permit_b2b');
    expect(() => gateway.setUserPermission('usr-004', 'whisper_to_ai', true)).toThrow(PermissionError);
    expect(gateway.getState().permissionOverrides).toEqual({});
  });

  it('managers without manage_staff_access cannot edit the matrix', () => {
    const gateway = createEcosystem();
    gateway.switchRole('senior_manager');
    expect(() => gateway.setUserPermission('usr-003', 'warm_transfer', true)).toThrow(PermissionError);
  });
});

describe('Theme switching', () => {
  it('setTheme flips the shared session theme', () => {
    const gateway = createEcosystem();
    expect(gateway.getState().session.theme).toBe('light');
    gateway.setTheme('dark');
    expect(gateway.getState().session.theme).toBe('dark');
    gateway.setTheme('light');
    expect(gateway.getState().session.theme).toBe('light');
  });
});
