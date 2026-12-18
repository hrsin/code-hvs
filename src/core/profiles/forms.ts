/** Checks the lab's profile forms (ADR-076). Anything doubtful is refused whole. */
import { z } from '@core/zod';
import { KIND_METRICS, KINDS, type ProfileInput, type Values } from './types';

export const USERNAME = /^[A-Za-z0-9_-]{1,39}$/;
/** A Stack Overflow user is its numeric id. */
export const SO_ID = /^\d{1,10}$/;
const MAX_METRICS = 8;

const link = z
  .string()
  .trim()
  .max(300)
  .refine((v) => {
    try {
      return new URL(v).protocol === 'https:';
    } catch {
      return false;
    }
  });

export function parseProfileForm(form: Record<string, string>): ProfileInput | null {
  const name = (form.name ?? '').trim();
  const kind = form.kind as (typeof KINDS)[number];
  if (!name || name.length > 60 || !KINDS.includes(kind)) return null;
  const url = link.safeParse(form.link ?? '');
  if (!url.success) return null;
  if (kind === 'manual') {
    const metrics = [
      ...new Set(
        (form.metrics ?? '')
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
      ),
    ];
    if (metrics.length === 0 || metrics.length > MAX_METRICS || metrics.some((m) => m.length > 40))
      return null;
    return { name, link: url.data, kind, username: null, metrics };
  }
  const username = (form.username ?? '').trim();
  if (!(kind === 'stackoverflow' ? SO_ID : USERNAME).test(username)) return null;
  return { name, link: url.data, kind, username, metrics: [...KIND_METRICS[kind]] };
}

const NUMBER = /^\d{1,13}(\.\d{1,2})?$/;

export function parseValuesForm(form: Record<string, string>, metrics: string[]): Values | null {
  const values: Values = {};
  for (const m of metrics) {
    const raw = (form[`m:${m}`] ?? '').trim();
    if (raw === '') {
      values[m] = null;
      continue;
    }
    const n = Number(raw);
    if (!NUMBER.test(raw) || !Number.isFinite(n) || n > 1e12) return null;
    values[m] = n;
  }
  return values;
}

/** Added by `npm run db:setup` (or the page) when there are no profiles yet. */
export const SEED_PROFILES: ProfileInput[] = [
  {
    name: 'GitHub',
    link: 'https://github.com/hrsin',
    kind: 'github',
    username: 'hrsin',
    metrics: [...KIND_METRICS.github],
  },
  {
    name: 'LeetCode',
    link: 'https://leetcode.com/u/hrsin/',
    kind: 'leetcode',
    username: 'hrsin',
    metrics: [...KIND_METRICS.leetcode],
  },
  {
    name: 'LinkedIn',
    link: 'https://www.linkedin.com/in/harshvsingh2027',
    kind: 'manual',
    username: null,
    metrics: ['followers', 'connections', 'profile views', 'post impressions'],
  },
];
