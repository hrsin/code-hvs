import { describe, expect, it } from 'vitest';
import { parseRoute } from '@core/city/routes';

describe('parseRoute', () => {
  it.each([
    ['/', { page: 'home' }],
    ['/about', { page: 'about' }],
    ['/about/', { page: 'about' }],
    ['/experience', { page: 'about', section: 'experience' }],
    ['/skills/', { page: 'about', section: 'skills' }],
    ['/projects', { page: 'projects' }],
    ['/contact', { page: 'contact' }],
    ['/projects/six-layer-ecu', { page: 'project', slug: 'six-layer-ecu' }],
  ])('%s', (path, route) => expect(parseRoute(path)).toEqual(route));

  it.each(['/lab', '/resume.pdf', '/projects/a/b', '/projects/No', '/aboutx', '/api/contact'])(
    'leaves %s to the server',
    (path) => expect(parseRoute(path)).toBeNull(),
  );
});
