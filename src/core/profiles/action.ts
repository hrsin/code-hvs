/**
 * The lab profile forms (ADR-076): add, edit, remove, enter numbers, update now. Anything doubtful
 * is a 400 with nothing changed; otherwise back to the page (303), at the card when it still exists.
 */
import { parseProfileForm, parseValuesForm } from './forms';
import type { ProfileStore } from './store';
import { dayOf } from './types';

export const PROFILES_PATH = '/lab/profiles';

export type ActionResult = { status: 303; location: string } | { status: 400 };

const BAD = { status: 400 } as const;
const back = (id?: number) =>
  ({ status: 303, location: id ? `${PROFILES_PATH}#profile-${id}` : PROFILES_PATH }) as const;

export async function handleProfileAction(
  store: ProfileStore,
  form: Record<string, string>,
  now: number,
  refreshOne: (id: number) => Promise<unknown>,
): Promise<ActionResult> {
  if (form.op === 'add') {
    const input = parseProfileForm(form);
    return input ? back(await store.create(input)) : BAD;
  }
  if (!/^\d{1,9}$/.test(form.id ?? '')) return BAD;
  const id = Number(form.id);
  const profile = await store.get(id);
  if (!profile) return BAD;
  switch (form.op) {
    case 'edit': {
      const input = parseProfileForm(form);
      if (!input) return BAD;
      await store.update(id, input);
      return back(id);
    }
    case 'remove':
      await store.remove(id);
      return back();
    case 'enter': {
      const values = parseValuesForm(form, profile.metrics);
      if (!values) return BAD;
      await store.putSnapshot(id, dayOf(now), values, now);
      return back(id);
    }
    case 'refresh':
      if (profile.kind === 'manual') return BAD;
      await refreshOne(id);
      return back(id);
    default:
      return BAD;
  }
}
