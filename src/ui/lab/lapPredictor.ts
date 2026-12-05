/**
 * LapPredictor adapter (ADR-040): validates the form with @core/ai/inference, loads the mock
 * model on first submit (dynamic import), renders the prediction as text. Field errors follow
 * FormField's markup: `data-invalid` on the field, `aria-invalid` + the described error line.
 */
import type { InferenceModel, LapInput, LapPrediction } from '@core/ai/inference';

const READY = 'lapReady';

function setError(form: HTMLFormElement, name: string, message: string | null): void {
  const control = form.elements.namedItem(name);
  if (!(control instanceof HTMLElement)) return;
  const field = control.closest<HTMLElement>('.field');
  const error = form.querySelector<HTMLElement>(`#${control.id}-error`);
  if (message) {
    field?.setAttribute('data-invalid', '');
    control.setAttribute('aria-invalid', 'true');
    control.setAttribute('aria-describedby', `${control.id}-error`);
  } else {
    field?.removeAttribute('data-invalid');
    control.removeAttribute('aria-invalid');
    control.removeAttribute('aria-describedby');
  }
  if (error) {
    // Keep the icon; replace the text after it.
    [...error.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).forEach((n) => n.remove());
    if (message) error.append(message);
    error.hidden = !message;
  }
}

function setup(root: HTMLElement): void {
  if (root.dataset[READY]) return;
  root.dataset[READY] = 'true';
  const form = root.querySelector<HTMLFormElement>('[data-lap-form]')!;
  const out = root.querySelector<HTMLElement>('[data-lap-out]')!;
  let model: InferenceModel<LapInput, LapPrediction> | null = null;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { load, validateLapInput, MOCK_LAP_TIME_URL } = await import('@core/ai/inference');
    const data = Object.fromEntries(new FormData(form));
    for (const key of ['trackLengthM', 'corners', 'stateOfChargePct', 'tyre']) {
      setError(form, key, null);
    }
    const checked = validateLapInput(data);
    if (!checked.ok) {
      setError(form, checked.field, checked.message);
      (form.elements.namedItem(checked.field) as HTMLElement | null)?.focus();
      return;
    }
    model ??= await load(MOCK_LAP_TIME_URL);
    const p = await model.predict(checked.value);
    const time = document.createElement('span');
    time.className = 'lap__time';
    time.textContent = `${p.lapTimeS.toFixed(2)} s ± ${p.rangeS.toFixed(2)}`;
    const note = document.createElement('span');
    note.className = 'lap__note';
    note.textContent = 'Mock output from a hand-written formula, not a trained model.';
    out.replaceChildren(time, note);
  });
}

export function bootLapPredictor(): void {
  document.querySelectorAll<HTMLElement>('[data-lap-predictor]').forEach(setup);
}
