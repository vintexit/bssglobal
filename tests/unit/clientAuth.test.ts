// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  demoLogin,
  getClientAuthState,
  openAuthModal,
  closeAuthModal,
  savedProfile,
  signIn,
  signOut,
  signUp,
} from '@/services/clientAuth';
import { countrySlug, visaByDate, validityLabel } from '@/data/destinationArt';
import { parseLocation, visaPath } from '@/shell/routing';

beforeEach(() => {
  localStorage.clear();
  signOut();
  closeAuthModal();
});

describe('clientAuth — sign up / sign in / demo session', () => {
  it('signs up locally and restores the saved profile', async () => {
    const user = await signUp({
      fullName: 'Nusrat Jahan',
      email: 'nusrat@example.com',
      phone: '+8801712345678',
      nationalityIso2: 'BD',
      password: 'secret123',
    });
    expect(user.fullName).toBe('Nusrat Jahan');
    expect(getClientAuthState().user?.email).toBe('nusrat@example.com');
    expect(savedProfile()).toEqual({ fullName: 'Nusrat Jahan', nationalityIso2: 'BD' });
  });

  it('rejects wrong passwords and signs in with the right ones', async () => {
    await signUp({
      fullName: 'Rakib',
      email: 'rakib@example.com',
      phone: '',
      nationalityIso2: 'NP',
      password: 'pass4321',
    });
    signOut();
    await expect(signIn('rakib@example.com', 'wrong')).rejects.toThrow();
    const user = await signIn('rakib@example.com', 'pass4321');
    expect(user.nationalityIso2).toBe('NP');
  });

  it('demo login signs in instantly and sign out clears the session', () => {
    const user = demoLogin();
    expect(user.fullName).toBe('Demo Traveler');
    expect(getClientAuthState().user?.provider).toBe('demo');
    signOut();
    expect(getClientAuthState().user).toBeNull();
  });

  it('opens and closes the auth modal', () => {
    openAuthModal();
    expect(getClientAuthState().modalOpen).toBe(true);
    closeAuthModal();
    expect(getClientAuthState().modalOpen).toBe(false);
  });
});

describe('destination slugs + URL routing', () => {
  it('builds stable country slugs', () => {
    expect(countrySlug('France')).toBe('france');
    expect(countrySlug('United Arab Emirates')).toBe('united-arab-emirates');
    expect(countrySlug('United Kingdom')).toBe('united-kingdom');
    expect(countrySlug('Türkiye')).toBe('turkiye');
    expect(visaPath('poland')).toBe('/visa/poland');
  });

  it('parses portal and visa routes', () => {
    expect(parseLocation('/')).toMatchObject({ portal: 'client', visaSlug: null, notFound: false });
    expect(parseLocation('/admin')).toMatchObject({ portal: 'admin', section: null, visaSlug: null, notFound: false });
    expect(parseLocation('/cockpit')).toMatchObject({ portal: 'admin', section: null, visaSlug: null, notFound: false });
    expect(parseLocation('/visa/united-kingdom')).toMatchObject({
      portal: 'client',
      visaSlug: 'united-kingdom',
      notFound: false,
    });
    expect(parseLocation('/visa/france/')).toMatchObject({ portal: 'client', visaSlug: 'france', notFound: false });
  });

  it('formats delivery dates and validity labels', () => {
    expect(visaByDate(48)).toMatch(/\d{1,2} \w{3}/);
    expect(validityLabel(90)).toBe('90 DAYS');
    expect(validityLabel(365)).toBe('1 YEAR');
    expect(validityLabel(730)).toBe('2 YEARS');
  });
});
