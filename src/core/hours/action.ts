/**
 * The lab hours forms (ADR-077): save a day, add a kind, remove a kind. Anything doubtful changes
 * nothing. A mistake the owner can fix goes back to the page with `error=` saying which; a request
 * no form makes is a 400. A saved day goes back to it with `saved=1`.
 */
import { isDay, ownerToday, parseHoursForm, parseKindForm } from './forms';
import type { HoursStore } from './store';
import { MAX_KINDS } from './types';

export const HOURS_PATH = '/lab/hours';

export type ActionResult = { status: 303; location: string } | { status: 400 };

/** Why a form was refused, for the page to say (`?error=`). */
export type HoursError = 'hours' | 'day' | 'kind';

const BAD = { status: 400 } as const;
const KINDS = { status: 303, location: `${HOURS_PATH}#hours-kinds` } as const;
const to = (location: string) => ({ status: 303, location }) as const;

export async function handleHoursAction(
  store: HoursStore,
  form: Record<string, string>,
  now: number,
): Promise<ActionResult> {
  const kinds = await store.kinds();
  switch (form.op) {
    case 'save': {
      const day = form.day ?? '';
      if (!isDay(day, ownerToday(now))) return to(`${HOURS_PATH}?error=day`);
      const hours = parseHoursForm(form, kinds);
      if (!hours) return to(`${HOURS_PATH}?day=${day}&error=hours`);
      await store.setDay(day, hours);
      return to(`${HOURS_PATH}?day=${day}&saved=1`);
    }
    case 'addKind': {
      const kind = parseKindForm(form, kinds);
      if (!kind) return to(`${HOURS_PATH}?error=kind#hours-kinds`);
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

export interface Notice {
  tone: 'ok' | 'error';
  text: string;
}

const ERRORS: Record<HoursError, string> = {
  hours:
    "Not saved: each box takes quarter hours from 0 to 24, and the day can't add up to more than 24.",
  day: 'Not saved: pick a day from 1 January 2020 to today.',
  kind: `Not added: a kind needs a name of up to 24 letters or digits, not a name already used (or GitHub, All or Date), and there can be ${MAX_KINDS} at most.`,
};

/** What the page says after a form, from its `error` and `saved` search parameters. */
export function hoursNotice(error: string | null, saved: string | null): Notice | null {
  if (error && error in ERRORS) return { tone: 'error', text: ERRORS[error as HoursError] };
  return saved === '1' ? { tone: 'ok', text: 'Saved.' } : null;
}
