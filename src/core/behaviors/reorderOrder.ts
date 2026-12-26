/**
 * The pure side of `reorder` (ADR-080): orders kept as a comma list in a cookie, so the server
 * renders the owner's layout and nothing jumps on load. Shared by the behavior and the page.
 */

/** Cookie name for one panel's order: `lab_layout_<panel>`. */
export const layoutCookie = (panel: string): string =>
  `lab_layout_${panel.replace(/[^a-z0-9_-]/gi, '')}`;

/** A saved order applied to the current items: unknown ids dropped, new ones placed by their default neighbour. */
export function applyOrder(ids: readonly string[], saved: readonly string[]): string[] {
  const known = new Set(ids);
  const kept = [...new Set(saved)].filter((id) => known.has(id));
  if (kept.length === 0) return [...ids];
  const out = [...kept];
  // A widget added since the order was saved follows the one it follows by default.
  ids.forEach((id, i) => {
    if (out.includes(id)) return;
    const before = ids
      .slice(0, i)
      .reverse()
      .find((prev) => out.includes(prev));
    out.splice(before === undefined ? 0 : out.indexOf(before) + 1, 0, id);
  });
  return out;
}

/** Moves the item at `from` to `to`; the others shift to make room (like app icons). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items];
  if (from < 0 || from >= out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(to, out.length)), 0, item!);
  return out;
}

/** `a,b,c` from a cookie value; anything odd is ignored. */
export function parseOrder(value: string | undefined | null): string[] {
  if (!value) return [];
  let text: string;
  try {
    text = decodeURIComponent(value);
  } catch {
    return [];
  }
  return text
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9-]{1,40}$/.test(s))
    .slice(0, 40);
}
