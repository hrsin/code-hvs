/**
 * contactForm: progressive enhancement for the contact `<form>` (Brief §11).
 * - Inline validation: a field is checked when it loses focus, then on every change once it has
 *   been checked (so nobody is scolded mid-word). The rules are the server's (`validateField`).
 * - Submit: validate all, focus the first bad field; otherwise post JSON with the time the form
 *   was on screen (a bot signal) and show loading → success / error on the submit button.
 * - Status goes to an aria-live region; any failure also shows a mailto prefilled with the
 *   visitor's message. Server field errors (422) land on their fields.
 * Opts: email (owner address for the mailto; required). Expected markup: controls named after
 * the contact fields inside `.field` wrappers with a `.field__error`; `[data-contact-submit]`,
 * `[data-contact-status]`, `[data-contact-fallback]` (an `<a>` inside a hidden `[data-contact-fallback-wrap]`).
 */
import { mailtoHref, outcomeMessage, sendContact, type ClientOutcome } from '../contact/client';
import { CONTACT_FIELDS, HONEYPOT, validateField, type ContactField } from '../contact/schema';
import { str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'contactForm';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Show or clear one field's error: wrapper flag, aria-invalid, describedby, message text. */
export function setFieldError(control: Control, message: string | null): void {
  const wrapper = control.closest('.field');
  const error = wrapper?.querySelector<HTMLElement>('.field__error');
  if (!wrapper || !error) return;
  const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  const without = ids.filter((id) => id !== error.id);
  if (message) {
    wrapper.setAttribute('data-invalid', '');
    control.setAttribute('aria-invalid', 'true');
    control.setAttribute('aria-describedby', [...without, error.id].join(' '));
    // Keep the icon (first element), replace the text after it.
    const icon = error.firstElementChild;
    error.replaceChildren(...(icon ? [icon] : []), document.createTextNode(message));
    error.hidden = false;
  } else {
    wrapper.removeAttribute('data-invalid');
    control.removeAttribute('aria-invalid');
    if (without.length) control.setAttribute('aria-describedby', without.join(' '));
    else control.removeAttribute('aria-describedby');
    error.hidden = true;
  }
}

export function attach(form: HTMLElement, opts: { email?: string } = {}): Cleanup {
  const email = str(opts.email, '');
  if (!(form instanceof HTMLFormElement) || !email) return noop;
  const controls = new Map<ContactField, Control>();
  for (const field of CONTACT_FIELDS) {
    const c = form.elements.namedItem(field);
    if (
      c instanceof HTMLInputElement ||
      c instanceof HTMLTextAreaElement ||
      c instanceof HTMLSelectElement
    )
      controls.set(field, c);
  }
  const submit = form.querySelector<HTMLButtonElement>('[data-contact-submit]');
  const status = form.querySelector<HTMLElement>('[data-contact-status]');
  const fallback = form.querySelector<HTMLAnchorElement>('[data-contact-fallback]');
  const fallbackWrap = fallback?.closest<HTMLElement>('[data-contact-fallback-wrap]');
  const shownAt = performance.now();
  const touched = new Set<ContactField>();
  let sending = false;
  let alive = true;

  const check = (field: ContactField): string | null => {
    const c = controls.get(field)!;
    const message = validateField(field, c.value);
    setFieldError(c, message);
    return message;
  };
  const fieldOf = (t: EventTarget | null) =>
    CONTACT_FIELDS.find((f) => controls.get(f) === t) ?? null;

  const onBlur = (e: FocusEvent) => {
    const field = fieldOf(e.target);
    if (!field) return;
    // An untouched empty field is left alone until submit: tabbing past is not a mistake.
    if (!touched.has(field) && controls.get(field)!.value === '') return;
    touched.add(field);
    check(field);
  };
  const onInput = (e: Event) => {
    const field = fieldOf(e.target);
    if (field && touched.has(field)) check(field);
    if (submit?.hasAttribute('data-state')) submit.removeAttribute('data-state');
  };

  const draft = () => ({
    name: controls.get('name')?.value ?? '',
    subject: controls.get('subject')?.value ?? '',
    message: controls.get('message')?.value ?? '',
  });
  const setStatus = (text: string, tone: 'info' | 'success' | 'error') => {
    if (!status) return;
    status.textContent = text;
    status.dataset.tone = tone;
  };
  const showFallback = (show: boolean) => {
    if (!fallback || !fallbackWrap) return;
    if (show) fallback.href = mailtoHref(email, draft());
    fallbackWrap.hidden = !show;
  };
  const finish = (outcome: ClientOutcome) => {
    sending = false;
    submit?.removeAttribute('aria-busy');
    submit?.setAttribute('data-state', outcome.ok ? 'success' : 'error');
    if (!outcome.ok && outcome.error === 'invalid') {
      let first: Control | undefined;
      for (const [field, message] of Object.entries(outcome.fields) as [ContactField, string][]) {
        const c = controls.get(field);
        if (!c) continue;
        touched.add(field);
        setFieldError(c, message);
        first ??= c;
      }
      first?.focus();
    }
    setStatus(outcomeMessage(outcome), outcome.ok ? 'success' : 'error');
    showFallback(!outcome.ok);
    if (outcome.ok) {
      form.reset();
      touched.clear();
    }
  };

  const onSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    if (sending) return;
    let firstBad: Control | undefined;
    for (const field of CONTACT_FIELDS) {
      touched.add(field);
      if (check(field)) firstBad ??= controls.get(field);
    }
    if (firstBad) {
      setStatus('Please fix the highlighted fields.', 'error');
      firstBad.focus();
      return;
    }
    sending = true;
    submit?.setAttribute('aria-busy', 'true');
    submit?.removeAttribute('data-state');
    setStatus('Sending…', 'info');
    showFallback(false);
    const honey = form.elements.namedItem(HONEYPOT);
    const outcome = await sendContact({
      ...draft(),
      email: controls.get('email')?.value ?? '',
      website: honey instanceof HTMLInputElement ? honey.value : '',
      elapsedMs: Math.round(performance.now() - shownAt),
    });
    if (alive) finish(outcome);
  };

  form.setAttribute('novalidate', ''); // our messages replace the browser's bubbles
  form.addEventListener('focusout', onBlur);
  form.addEventListener('input', onInput);
  form.addEventListener('change', onInput);
  form.addEventListener('submit', onSubmit);
  return () => {
    alive = false;
    form.removeEventListener('focusout', onBlur);
    form.removeEventListener('input', onInput);
    form.removeEventListener('change', onInput);
    form.removeEventListener('submit', onSubmit);
    form.removeAttribute('novalidate');
    submit?.removeAttribute('aria-busy');
  };
}
