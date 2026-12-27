import { describe, expect, it } from 'vitest';
import { parseLocation } from '@/shell/routing';

describe('parseLocation', () => {
  it('serves the known portals', () => {
    expect(parseLocation('/')).toMatchObject({ portal: 'client', notFound: false });
    expect(parseLocation('/admin')).toMatchObject({ portal: 'admin', section: null, notFound: false });
  });

  it('gives every admin section its own address, and folds the old cockpit links in', () => {
    expect(parseLocation('/admin/calls')).toMatchObject({ portal: 'admin', section: 'calls', notFound: false });
    expect(parseLocation('/admin/check-desk')).toMatchObject({ portal: 'admin', section: 'check-desk' });
    // the cockpit now lives inside the admin portal
    expect(parseLocation('/cockpit')).toMatchObject({ portal: 'admin', section: null });
    expect(parseLocation('/cockpit/studio')).toMatchObject({ portal: 'admin', section: 'studio' });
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
