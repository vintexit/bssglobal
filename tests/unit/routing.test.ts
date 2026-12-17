import { describe, expect, it } from 'vitest';
import { parseLocation } from '@/shell/routing';

describe('parseLocation', () => {
  it('serves the known portals', () => {
    expect(parseLocation('/')).toMatchObject({ portal: 'client', notFound: false });
    expect(parseLocation('/admin')).toMatchObject({ portal: 'admin', notFound: false });
    expect(parseLocation('/cockpit')).toMatchObject({ portal: 'cockpit', notFound: false });
  });

  it('keeps country visa pages deep-linkable', () => {
    expect(parseLocation('/visa/france')).toMatchObject({
      portal: 'client',
      visaSlug: 'france',
      notFound: false,
    });
  });

  it('flags an unknown path instead of silently showing the home page', () => {
    expect(parseLocation('/visa')).toMatchObject({ notFound: true });
    expect(parseLocation('/nonsense/deep/link')).toMatchObject({ notFound: true });
  });

  it('ignores a trailing slash', () => {
    expect(parseLocation('/admin/')).toMatchObject({ portal: 'admin', notFound: false });
  });
});
