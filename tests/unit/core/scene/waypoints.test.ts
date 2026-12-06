import {
  declaredWaypoint,
  isDetailRoute,
  normalizePath,
  routeToWaypoint,
} from '@core/scene/routes';
import { WAYPOINT_NAMES } from '@core/scene/types';
import { LANDING_PATH, WAYPOINTS } from '@core/scene/waypoints';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../../../e2e/routes';

describe('waypoints', () => {
  it('defines every named waypoint with a sane pose', () => {
    for (const name of WAYPOINT_NAMES) {
      const wp = WAYPOINTS[name];
      expect(wp.name).toBe(name);
      expect(wp.fov).toBeGreaterThan(10);
      expect(wp.fov).toBeLessThan(120);
      expect(wp.position).not.toEqual(wp.target); // a camera needs a direction
    }
  });

  it('landing path follows Brief §7.2', () => {
    expect(LANDING_PATH).toEqual(['hero', 'projects', 'experience', 'skills', 'contact']);
  });
});

describe('declaredWaypoint', () => {
  it('accepts a known waypoint name a page declares; anything else is null', () => {
    expect(declaredWaypoint('notFound')).toBe('notFound');
    expect(declaredWaypoint('hero')).toBe('hero');
    expect(declaredWaypoint('nowhere')).toBeNull();
    expect(declaredWaypoint('')).toBeNull();
    expect(declaredWaypoint(undefined)).toBeNull();
    expect(declaredWaypoint(null)).toBeNull();
  });
});

describe('routeToWaypoint', () => {
  it('maps every Brief §3 route', () => {
    const expected: Record<(typeof ROUTES)[number], string> = {
      '/': 'hero',
      '/projects': 'projects',
      '/projects/six-layer-ecu': 'projects',
      '/experience': 'experience',
      '/skills': 'skills',
      '/contact': 'contact',
      '/lab': 'lab',
    };
    for (const route of ROUTES) expect(routeToWaypoint(route)).toBe(expected[route]);
    expect(routeToWaypoint('/404')).toBe('notFound');
    expect(routeToWaypoint('/lab/ui')).toBe('lab');
  });

  it('every mapped waypoint exists', () => {
    for (const route of [...ROUTES, '/404', '/nope']) {
      expect(WAYPOINTS[routeToWaypoint(route)]).toBeDefined();
    }
  });

  it('normalises slashes, index.html, query and hash', () => {
    expect(normalizePath('/projects/')).toBe('/projects');
    expect(normalizePath('/index.html')).toBe('/');
    expect(normalizePath('/skills/index.html?x=1#top')).toBe('/skills');
    expect(routeToWaypoint('/experience/#bms')).toBe('experience');
    expect(routeToWaypoint('')).toBe('hero');
  });

  it('does not match on partial segments; unknown paths are 404s', () => {
    expect(routeToWaypoint('/projectsx')).toBe('notFound');
    expect(routeToWaypoint('/random/page')).toBe('notFound');
  });
});

describe('isDetailRoute', () => {
  it('dims the §10 detail pages only', () => {
    for (const p of ['/projects', '/projects/six-layer-ecu/', '/experience#bms', '/skills'])
      expect(isDetailRoute(p), p).toBe(true);
    for (const p of ['/', '/contact', '/lab', '/lab/scene', '/404', '/projectsx'])
      expect(isDetailRoute(p), p).toBe(false);
  });
});
