import { describe, expect, it } from 'vitest';
import { GRAPH, getSkillGroups, layoutSkillGraph, shortSkillName } from '@core/content/skillGraph';
import {
  projectSchema,
  type Experience,
  type ProjectInput,
  type Skills,
} from '@core/content/types';

const mk = (p: Partial<ProjectInput> & { slug: string; order: number }) =>
  projectSchema.parse({ title: `T ${p.slug}`, summary: 's', category: ['web'], ...p });
const projects = [
  mk({ slug: 'ecu', order: 1 }),
  mk({ slug: 'web', order: 2 }),
  mk({ slug: 'hidden', order: 3, visibility: 'unlisted' }),
  mk({ slug: 'secret', order: 4, visibility: 'lab' }),
];
const experience = [
  { org: 'O', role: 'BMS Engineer', anchor: 'bms', period: { start: '2023-01' } },
] as Experience[];
const skills: Skills = {
  groups: [
    {
      id: 'sw',
      label: 'Software',
      note: 'n',
      items: [
        { name: 'Python (Tkinter, data pipelines)', usedIn: ['web', 'bms', 'hidden', 'secret'] },
        { name: 'Rust', usedIn: [] },
      ],
    },
    { id: 'hw', label: 'Hardware', items: [{ name: 'CAN Bus / DBC', usedIn: ['ecu', 'bms'] }] },
  ],
};

describe('getSkillGroups', () => {
  const groups = getSkillGroups(skills, projects, experience);

  it('resolves usedIn to public projects and roles, dropping unlisted/lab refs', () => {
    const py = groups[0]!.items[0]!;
    expect(py.id).toBe('skill-python-tkinter-data-pipelines');
    expect(py.short).toBe('Python');
    expect(py.usedIn).toEqual([
      { id: 'project-web', kind: 'project', label: 'T web', href: '/projects/web' },
      { id: 'role-bms', kind: 'role', label: 'BMS Engineer', href: '/experience#bms' },
    ]);
    expect(groups[0]!.items[1]!.usedIn).toEqual([]);
    expect(groups[0]!.note).toBe('n');
  });

  it('short names drop parentheticals but never become empty', () => {
    expect(shortSkillName('CAN Bus / DBC (Vector CANalyzer, CANdb++)')).toBe('CAN Bus / DBC');
    expect(shortSkillName('(x)')).toBe('(x)');
  });

  it('lays out skills with evidence left, targets right, with neighbours both ways', () => {
    const g = layoutSkillGraph(groups);
    const skillsCol = g.nodes.filter((n) => n.kind === 'skill');
    expect(skillsCol.map((n) => n.label)).toEqual(['Python', 'CAN Bus / DBC']); // Rust has none
    expect(skillsCol.every((n) => n.x === GRAPH.skillX)).toBe(true);
    const right = g.nodes.filter((n) => n.kind !== 'skill');
    expect(right.every((n) => n.x === GRAPH.targetX)).toBe(true);
    // Ordered by the mean row of their skills: web (0) < bms (0.5) < ecu (1).
    expect(right.map((n) => n.id)).toEqual(['project-web', 'role-bms', 'project-ecu']);
    expect(g.edges).toHaveLength(4);
    expect(g.edges[0]!.d).toMatch(/^M380 \d+C490 \d+ 490 \d+ 600 \d+$/);
    expect(g.neighbours['role-bms']!.sort()).toEqual([
      'skill-can-bus-dbc',
      'skill-python-tkinter-data-pipelines',
    ]);
    expect(g.height).toBe(GRAPH.pad * 2 + 2 * GRAPH.row);
    // Every node sits inside the drawing.
    expect(g.nodes.every((n) => n.y >= GRAPH.pad && n.y <= g.height - GRAPH.pad)).toBe(true);
  });

  it('an empty graph still has a valid size', () => {
    const g = layoutSkillGraph([]);
    expect(g.nodes).toEqual([]);
    expect(g.height).toBe(GRAPH.pad * 2);
  });
});
