import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as contactForm from '@core/behaviors/contactForm';

const field = (id: string, control: string, hint = false) => `
  <div class="field">
    <label for="${id}">${id}</label>${control}
    ${hint ? `<p class="field__hint" id="${id}-hint">hint</p>` : ''}
    <p class="field__error" id="${id}-error" hidden><svg></svg></p>
  </div>`;

function mount() {
  document.body.innerHTML = `
    <form id="f">
      ${field('name', '<input id="name" name="name">')}
      ${field('email', '<input id="email" name="email" type="email">')}
      ${field('subject', '<select id="subject" name="subject"><option value="">Choose</option><option value="job">Job</option></select>')}
      ${field('message', '<textarea id="message" name="message" aria-describedby="message-hint"></textarea>', true)}
      <div aria-hidden="true"><input name="website" tabindex="-1"></div>
      <button type="submit" data-contact-submit>Send</button>
      <p role="status" data-contact-status></p>
      <p data-contact-fallback-wrap hidden><a data-contact-fallback href="mailto:me@example.test">Email</a></p>
    </form>`;
  const form = document.getElementById('f') as HTMLFormElement;
  const get = <T extends HTMLElement>(sel: string) => form.querySelector<T>(sel)!;
  return {
    form,
    name: get<HTMLInputElement>('#name'),
    email: get<HTMLInputElement>('#email'),
    subject: get<HTMLSelectElement>('#subject'),
    message: get<HTMLTextAreaElement>('#message'),
    honey: get<HTMLInputElement>('[name=website]'),
    submit: get<HTMLButtonElement>('[data-contact-submit]'),
    status: get<HTMLElement>('[data-contact-status]'),
    fallbackWrap: get<HTMLElement>('[data-contact-fallback-wrap]'),
    fallback: get<HTMLAnchorElement>('[data-contact-fallback]'),
  };
}

const type = (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) => {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const blur = (el: HTMLElement) => el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
const submitForm = (form: HTMLFormElement) =>
  form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
const errorText = (id: string) => document.getElementById(`${id}-error`)!.textContent;
const settle = () => new Promise((r) => setTimeout(r, 0));

function fillValid(p: ReturnType<typeof mount>) {
  type(p.name, 'Ada Lovelace');
  type(p.email, 'ada@example.test');
  p.subject.value = 'job';
  type(p.message, 'Hello, this is a long enough message.');
}

let cleanup: () => void = () => {};
beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('contactForm', () => {
  it('needs a form and an email', () => {
    const p = mount();
    expect(contactForm.attach(p.form, {})).toBeTypeOf('function');
    expect(p.form.hasAttribute('novalidate')).toBe(false);
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    expect(p.form.hasAttribute('novalidate')).toBe(true);
  });

  it('validates on blur, then on every change; tabbing past an empty field is quiet', () => {
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    blur(p.name);
    expect(p.name.hasAttribute('aria-invalid')).toBe(false);

    type(p.name, 'A');
    expect(p.name.hasAttribute('aria-invalid')).toBe(false); // not before the first blur
    blur(p.name);
    expect(p.name.getAttribute('aria-invalid')).toBe('true');
    expect(p.name.getAttribute('aria-describedby')).toBe('name-error');
    expect(p.name.closest('.field')!.hasAttribute('data-invalid')).toBe(true);
    expect(errorText('name')).toMatch(/at least 2/);
    expect(document.querySelector('#name-error svg')).not.toBeNull(); // icon kept

    type(p.name, 'Ad');
    expect(p.name.hasAttribute('aria-invalid')).toBe(false);
    expect(p.name.hasAttribute('aria-describedby')).toBe(false);
    expect(document.getElementById('name-error')!.hidden).toBe(true);
  });

  it('keeps the hint in aria-describedby next to the error', () => {
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    type(p.message, 'short');
    blur(p.message);
    expect(p.message.getAttribute('aria-describedby')).toBe('message-hint message-error');
    type(p.message, 'Now this one is certainly long enough.');
    expect(p.message.getAttribute('aria-describedby')).toBe('message-hint');
  });

  it('blocks an invalid submit, marks every bad field and focuses the first', () => {
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    submitForm(p.form);
    expect(fetch).not.toHaveBeenCalled();
    for (const id of ['name', 'email', 'subject', 'message'])
      expect(document.getElementById(id)!.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(p.name);
    expect(p.status.textContent).toMatch(/highlighted/);
  });

  it('sends JSON with the honeypot and elapsed time, then shows success and resets', async () => {
    let resolve!: (r: Response) => void;
    vi.mocked(fetch).mockReturnValue(new Promise((r) => (resolve = r)));
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    fillValid(p);
    submitForm(p.form);
    expect(p.submit.getAttribute('aria-busy')).toBe('true');
    expect(p.status.textContent).toMatch(/Sending/);
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0]![1]!.body as string);
    expect(body).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      subject: 'job',
      website: '',
    });
    expect(body.elapsedMs).toBeTypeOf('number');

    submitForm(p.form); // double submit while sending is ignored
    expect(fetch).toHaveBeenCalledTimes(1);

    resolve(new Response(JSON.stringify({ ok: true })));
    await settle();
    await settle();
    expect(p.submit.hasAttribute('aria-busy')).toBe(false);
    expect(p.submit.getAttribute('data-state')).toBe('success');
    expect(p.status.textContent).toMatch(/sent/i);
    expect(p.status.dataset.tone).toBe('success');
    expect(p.fallbackWrap.hidden).toBe(true);
    expect(p.name.value).toBe('');
  });

  it('on failure shows the error and a prefilled mailto, keeping the text', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'unavailable', mailto: 'mailto:x' }), {
        status: 503,
      }),
    );
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    fillValid(p);
    submitForm(p.form);
    await settle();
    await settle();
    expect(p.submit.getAttribute('data-state')).toBe('error');
    expect(p.status.textContent).toMatch(/email me directly/);
    expect(p.fallbackWrap.hidden).toBe(false);
    expect(p.fallback.href).toMatch(/^mailto:me@example\.test\?subject=Job%20opportunity/);
    expect(decodeURIComponent(p.fallback.href)).toContain('long enough message');
    expect(p.message.value).toMatch(/long enough/);

    type(p.message, p.message.value + '!'); // editing again clears the error flash
    expect(p.submit.hasAttribute('data-state')).toBe(false);
  });

  it('puts server field errors on their fields', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: false,
          error: 'invalid',
          fields: { email: 'Server says no.' },
          mailto: 'mailto:x',
        }),
        { status: 422 },
      ),
    );
    const p = mount();
    cleanup = contactForm.attach(p.form, { email: 'me@example.test' });
    fillValid(p);
    submitForm(p.form);
    await settle();
    await settle();
    expect(p.email.getAttribute('aria-invalid')).toBe('true');
    expect(errorText('email')).toBe('Server says no.');
    expect(document.activeElement).toBe(p.email);
  });

  it('cleans up its listeners', () => {
    const p = mount();
    contactForm.attach(p.form, { email: 'me@example.test' })();
    expect(p.form.hasAttribute('novalidate')).toBe(false);
    submitForm(p.form);
    expect(fetch).not.toHaveBeenCalled();
  });
});
