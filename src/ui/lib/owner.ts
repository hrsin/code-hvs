/**
 * The owner's browser is not counted (ADR-075). Signed-in lab pages mark it; the switch on
 * /lab/analytics lets the owner be counted after all. Survives page swaps.
 */
import { markOwner, ownerCounted, setOwnerCounted } from '@core/analytics/client';

let booted = false;

const inSignedInLab = () =>
  /^\/lab(\/|$)/.test(location.pathname) && !location.pathname.startsWith('/lab/login');

function render(): void {
  const box = document.querySelector<HTMLInputElement>('[data-owner-switch]');
  if (box) box.checked = ownerCounted(localStorage);
}

export function bootOwner(): void {
  const page = () => {
    if (inSignedInLab()) markOwner(localStorage);
    render();
  };
  if (!booted) {
    booted = true;
    document.addEventListener('change', (e) => {
      const box = (e.target as Element | null)?.closest<HTMLInputElement>('[data-owner-switch]');
      if (box) setOwnerCounted(localStorage, box.checked);
    });
    document.addEventListener('astro:page-load', page);
  }
  page();
}
