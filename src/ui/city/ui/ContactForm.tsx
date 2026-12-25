import { useEffect, useId, useRef, useState } from 'react';
import { identity } from '@core/city/content';
import { mailtoHref, outcomeMessage, sendContact } from '@core/contact/client';
import {
  CONTACT_FIELDS,
  HONEYPOT,
  LIMITS,
  SUBJECT_LABELS,
  SUBJECTS,
  validateField,
  type ContactField,
} from '@core/contact/schema';
import { liquid } from '@core/city/action/liquid';
import { useDay } from './theme';
import './Action.css';

type Values = Record<ContactField, string>;
type Errors = Partial<Record<ContactField, string>>;
/** What happens in the form, for something beside it to act out. Fields are numbered as in CONTACT_FIELDS. */
export interface FormSignals {
  /** which fields are right, whenever that may have changed */
  valid(fields: boolean[]): void;
  typed(): void;
  refused(field: number): void;
  sent(): void;
}
type Phase = 'idle' | 'sending' | 'sent' | 'failed';

const EMPTY: Values = { name: '', email: '', subject: '', message: '' };
const BUTTON: Record<Phase, string> = {
  idle: 'Transmit',
  sending: 'Sending…',
  sent: 'Message sent',
  failed: 'Try again',
};
/** the words the liquid surges into on a press */
const SURGE = 'To my inbox';

/**
 * The contact form, in the city's last section and on the contact page. It posts to /api/contact; whatever goes
 * wrong, the message stays in the form and an email link carries it too.
 */
export function ContactForm({
  signals,
  button = 'liquid',
}: {
  signals?: FormSignals;
  /** the contact page's Ferrofluid button, or one of the city's signs */
  button?: 'liquid' | 'sign';
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const trap = useRef<HTMLInputElement>(null);
  const shown = useRef(0);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [status, setStatus] = useState('');
  const send = useRef<HTMLButtonElement>(null);
  const drawing = useRef<HTMLCanvasElement>(null);
  const day = useDay();
  const word = BUTTON[phase];
  // the Ferrofluid button (ADR-082), drawn afresh when its words change
  useEffect(
    () =>
      button === 'liquid' ? liquid(send.current!, drawing.current!, word, SURGE, day) : undefined,
    [button, word, day],
  );

  useEffect(() => void (shown.current = performance.now()), []);

  useEffect(() => {
    signals?.valid(CONTACT_FIELDS.map((f) => !validateField(f, values[f])));
  }, [signals, values]);

  const check = (field: ContactField, value: string) =>
    setErrors((e) => ({ ...e, [field]: validateField(field, value) ?? undefined }));
  const set = (field: ContactField) => (e: { target: { value: string } }) => {
    const { value } = e.target;
    setValues((v) => ({ ...v, [field]: value }));
    signals?.typed();
    if (errors[field]) check(field, value); // clears as soon as it is right
    if (phase === 'sent' || phase === 'failed') setPhase('idle');
  };
  const refuse = (found: Errors) => {
    setErrors(found);
    CONTACT_FIELDS.forEach((f, i) => found[f] && signals?.refused(i));
    const first = CONTACT_FIELDS.find((f) => found[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  const submit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (phase === 'sending') return;
    const found: Errors = {};
    for (const f of CONTACT_FIELDS) {
      const problem = validateField(f, values[f]);
      if (problem) found[f] = problem;
    }
    if (Object.keys(found).length) {
      setStatus('Please fix the highlighted fields.');
      return refuse(found);
    }
    setPhase('sending');
    setStatus('Sending your message…');
    // The server takes anything faster than a person for a bot and drops it silently: an autofilled form waits.
    const early = LIMITS.minElapsedMs + 100 - (performance.now() - shown.current);
    if (early > 0) await new Promise((done) => setTimeout(done, early));
    const outcome = await sendContact({
      ...values,
      [HONEYPOT]: trap.current?.value ?? '',
      elapsedMs: Math.round(performance.now() - shown.current),
    });
    setStatus(outcomeMessage(outcome));
    if (outcome.ok) {
      setPhase('sent');
      signals?.sent();
      setValues(EMPTY);
      setErrors({});
      return;
    }
    setPhase('failed');
    if (outcome.error === 'invalid') refuse(outcome.fields);
  };

  const field = (name: ContactField) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    onChange: set(name),
    onBlur: () => values[name] && check(name, values[name]),
    required: true,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  });
  const problem = (name: ContactField) =>
    errors[name] && (
      <span id={`${id}-${name}-error`} className="field__error">
        {errors[name]}
      </span>
    );

  return (
    <form
      ref={form}
      className="form"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-label="Contact"
      data-phase={phase}
    >
      <div className="form__pair">
        <div className="field">
          <label htmlFor={`${id}-name`}>Name</label>
          <input
            {...field('name')}
            autoComplete="name"
            maxLength={LIMITS.name.max}
            placeholder="Your name"
          />
          {problem('name')}
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            {...field('email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={LIMITS.email.max}
            placeholder="name@example.com"
          />
          {problem('email')}
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-subject`}>About</label>
        <select {...field('subject')}>
          <option value="" disabled>
            Choose a topic
          </option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {SUBJECT_LABELS[s]}
            </option>
          ))}
        </select>
        {problem('subject')}
      </div>
      <div className="field">
        <label htmlFor={`${id}-message`}>Message</label>
        <textarea
          {...field('message')}
          rows={3}
          maxLength={LIMITS.message.max}
          placeholder="Your message"
        />
        {problem('message')}
      </div>
      {/* for bots: people never see it or reach it */}
      <div className="form__trap" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input ref={trap} id={`${id}-website`} name={HONEYPOT} tabIndex={-1} autoComplete="off" />
      </div>
      <button
        ref={send}
        className={`${button === 'liquid' ? 'action action--liquid' : 'sign-action'} form__send`}
        type="submit"
        aria-disabled={phase === 'sending'}
      >
        {button === 'liquid' && <canvas ref={drawing} aria-hidden="true" />}
        <span>{word}</span>
      </button>
      <p className="form__status" role="status" data-phase={phase}>
        {status}
        {phase === 'failed' && (
          <>
            {' '}
            <a href={mailtoHref(identity.email, values)}>Email it instead</a>
          </>
        )}
      </p>
    </form>
  );
}
