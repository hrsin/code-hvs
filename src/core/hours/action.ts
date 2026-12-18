/**
 * The lab hours forms (ADR-077): save a day, add a kind, remove a kind. Anything doubtful is a 400
 * with nothing changed; otherwise back to the page (303).
 */
import { isDay, ownerToday, parseHoursForm, parseKindForm } from './forms';
import type { HoursStore } from './store';

export const HOURS_PATH = '/lab/hours';

export type ActionResult = { status: 303; location: string } | { status: 400 };

const BAD = { status: 400 } as const;
const KINDS = { status: 303, location: `${HOURS_PATH}#hours-kinds` } as const;

export async function handleHoursAction(
  store: HoursStore,
  form: Record<string, string>,
  now: number,
): Promise<ActionResult> {
  const kinds = await store.kinds();
  switch (form.op) {
    case 'save': {
      const day = form.day ?? '';
      if (!isDay(day, ownerToday(now))) return BAD;
      const hours = parseHoursForm(form, kinds);
      if (!hours) return BAD;
      await store.setDay(day, hours);
      return { status: 303, location: `${HOURS_PATH}?day=${day}` };
    }
    case 'addKind': {
      const kind = parseKindForm(form, kinds);
      if (!kind) return BAD;
      await store.addKind(kind);
      return KINDS;
    }
    case 'removeKind':
      if (!kinds.some((k) => k.id === form.id)) return BAD;
      await store.removeKind(form.id!);
      return KINDS;
    default:
      return BAD;
  }
}
