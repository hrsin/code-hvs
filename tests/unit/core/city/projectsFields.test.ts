import { describe, expect, it, vi } from 'vitest';

vi.mock('@core/city/showcase/content', () => ({ PROJECTS: [{ slug: 'first' }] }));
const { ALL, fields, inField, memory, openFrom, takeOpening } =
  await import('@core/city/projects/memory');

const list = [{ fields: ['Embedded'] }, { fields: ['Web', 'AI'] }, { fields: ['Web'] }];

describe('the fields of the projects page', () => {
  it('counts each one that a project has, after all of them', () => {
    expect(fields(list)).toEqual([
      { name: ALL, count: 3 },
      { name: 'Embedded', count: 1 },
      { name: 'Web', count: 2 },
      { name: 'AI', count: 1 },
    ]);
  });

  it('narrows to one', () => {
    expect(inField(list, 'Web')).toEqual([list[1], list[2]]);
    expect(inField(list, ALL)).toBe(list);
  });
});

it('starts on the wall at the first project', () => {
  expect(memory).toEqual({ view: 'wall', field: ALL, slug: 'first' });
});

it('gives the picture a project opens from once', () => {
  const box = {} as DOMRect;
  openFrom(box);
  expect([takeOpening(), takeOpening()]).toEqual([box, null]);
});
