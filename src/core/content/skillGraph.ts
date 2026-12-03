/**
 * The skills ↔ evidence graph behind `/skills` (Brief §10): every skill with its resolved
 * "used in" links (public projects and experience roles), plus a deterministic two-column
 * layout for the constellation view (skills left, projects/roles right, curved edges). Pure
 * data: the SVG is drawn by the UI adapter.
 */
import { experienceHref, getPublicProjects, projectHref } from './selectors';
import type { Experience, Project, Skills } from './types';

export type UsageKind = 'project' | 'role';

export interface SkillUsage {
  /** Graph node id (`project-<slug>` / `role-<anchor>`). */
  id: string;
  kind: UsageKind;
  label: string;
  href: string;
}

export interface SkillEntry {
  /** Graph node id (`skill-<slug of the name>`). */
  id: string;
  name: string;
  /** The name without its parenthetical detail, for tight spaces. */
  short: string;
  usedIn: SkillUsage[];
}

export interface SkillGroupEntry {
  id: string;
  label: string;
  note?: string | undefined;
  items: SkillEntry[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const shortSkillName = (name: string): string =>
  name.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || name;

/**
 * Skills with resolved evidence. A `usedIn` ref that is not a public project or a role anchor
 * (an unlisted or lab project) is dropped, so the page never links to something hidden.
 */
export function getSkillGroups(
  skills: Skills,
  projects: readonly Project[],
  experience: readonly Experience[],
): SkillGroupEntry[] {
  const targets = new Map<string, SkillUsage>();
  for (const p of getPublicProjects(projects)) {
    targets.set(p.slug, {
      id: `project-${p.slug}`,
      kind: 'project',
      label: p.title,
      href: projectHref(p.slug),
    });
  }
  for (const r of experience) {
    targets.set(r.anchor, {
      id: `role-${r.anchor}`,
      kind: 'role',
      label: r.role,
      href: experienceHref(r.anchor),
    });
  }
  return skills.groups.map((g) => ({
    id: g.id,
    label: g.label,
    note: g.note,
    items: g.items.map((i) => ({
      id: `skill-${slug(i.name)}`,
      name: i.name,
      short: shortSkillName(i.name),
      usedIn: i.usedIn.flatMap((ref) => targets.get(ref) ?? []),
    })),
  }));
}

export interface GraphNode {
  id: string;
  kind: 'skill' | UsageKind;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  /** SVG path data (a horizontal S-curve between the two columns). */
  d: string;
}

export interface SkillGraphLayout {
  width: number;
  height: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Node id → ids of its neighbours (for hover highlighting). */
  neighbours: Record<string, string[]>;
}

/**
 * Drawing units. Labels sit outside the columns (skills end-anchored on the left, targets
 * start-anchored on the right): ~36 mono characters at 16 units fit each side.
 */
export const GRAPH = { width: 1040, row: 56, pad: 40, skillX: 380, targetX: 600 } as const;

/**
 * Two columns: skills that have evidence (content order) on the left, their projects/roles on
 * the right ordered by the mean row of the skills that point at them (fewer crossings). Both
 * columns are centred vertically against the taller one.
 */
export function layoutSkillGraph(groups: readonly SkillGroupEntry[]): SkillGraphLayout {
  const skills = groups.flatMap((g) => g.items).filter((s) => s.usedIn.length > 0);
  const rowOf = new Map(skills.map((s, i) => [s.id, i]));
  const targets = new Map<string, SkillUsage & { rows: number[] }>();
  for (const s of skills) {
    for (const u of s.usedIn) {
      const t = targets.get(u.id) ?? { ...u, rows: [] };
      t.rows.push(rowOf.get(s.id)!);
      targets.set(u.id, t);
    }
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const right = [...targets.values()].sort(
    (a, b) => mean(a.rows) - mean(b.rows) || a.label.localeCompare(b.label),
  );

  const rows = Math.max(skills.length, right.length, 1);
  const height = GRAPH.pad * 2 + (rows - 1) * GRAPH.row;
  const column = (n: number, i: number) => GRAPH.pad + ((rows - n) * GRAPH.row) / 2 + i * GRAPH.row;

  const nodes: GraphNode[] = [
    ...skills.map((s, i) => ({
      id: s.id,
      kind: 'skill' as const,
      label: s.short,
      x: GRAPH.skillX,
      y: column(skills.length, i),
    })),
    ...right.map((t, i) => ({
      id: t.id,
      kind: t.kind,
      label: t.label,
      x: GRAPH.targetX,
      y: column(right.length, i),
    })),
  ];
  const at = new Map(nodes.map((n) => [n.id, n]));
  const mid = (GRAPH.skillX + GRAPH.targetX) / 2;
  const edges: GraphEdge[] = skills.flatMap((s) =>
    s.usedIn.map((u) => {
      const a = at.get(s.id)!;
      const b = at.get(u.id)!;
      return {
        from: s.id,
        to: u.id,
        d: `M${a.x} ${a.y}C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`,
      };
    }),
  );
  const neighbours: Record<string, string[]> = {};
  for (const e of edges) {
    (neighbours[e.from] ??= []).push(e.to);
    (neighbours[e.to] ??= []).push(e.from);
  }
  return { width: GRAPH.width, height, nodes, edges, neighbours };
}
