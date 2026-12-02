/** Lab-only wiring for demos that need a little page script (toasts, sound toggle, cursor label). */
import { isSoundEnabled, setSoundEnabled } from '@core/behaviors';
import { CURSOR_LABEL_EVENT, type CursorLabelDetail } from '@core/behaviors/cursorLabel';
import { showToast, type ToastTone } from '@core/ui/toast';

const MESSAGES: Record<string, string> = {
  info: 'Uplink established.',
  success: 'Message sent. Thanks!',
  danger: 'Transmission failed. Try again.',
};

export function initLabDemo(): void {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const toastBtn = t?.closest<HTMLElement>('[data-lab-toast]');
    if (toastBtn) {
      const tone = toastBtn.dataset.labToast as ToastTone;
      showToast(MESSAGES[tone] ?? 'Hello', { tone });
    }
    const soundBtn = t?.closest<HTMLElement>('[data-lab-sound-toggle]');
    if (soundBtn) setSoundEnabled(!isSoundEnabled());
  });

  const renderSound = () => {
    const on = isSoundEnabled();
    document.querySelectorAll<HTMLElement>('[data-lab-sound-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(on));
      const label = btn.querySelector('.btn__label');
      if (label) label.textContent = `Sound: ${on ? 'on' : 'off'}`;
      btn.querySelector('use')?.setAttribute('href', `#i-sound-${on ? 'on' : 'off'}`);
    });
  };
  document.addEventListener('hvs:sound-change', renderSound);
  renderSound();

  const out = document.querySelector('[data-lab-cursor-out]');
  document.addEventListener(CURSOR_LABEL_EVENT, (e) => {
    const { label } = (e as CustomEvent<CursorLabelDetail>).detail;
    if (out) out.textContent = `cursor label: ${label ?? '—'}`;
  });
}
