// A station departure board: one flap for each letter. A new word arrives letter by letter, each flap turning a few
// times on the way; the ones that already show the right letter stay still.

const LETTERS = 'AEHKMNRSTUX0247';
const TURN = 60; // ms for one flap

export const still = matchMedia('(prefers-reduced-motion: reduce)');
/** ms a pressed button's last word gets before the page changes */
export const FLAP_WAIT = 420;

/** The letters a board of this size shows, blank flaps included. */
export const fitted = (text: string, size: number): string[] => {
  const letters = [...text];
  return Array.from({ length: size }, (_, i) => letters[i] ?? ' ');
};

export interface Board {
  show: (text: string) => void;
  stop: () => void;
}

/** Runs the flaps in `cells`. They must already show something. */
export function board(cells: HTMLElement[]): Board {
  const timers = new Map<HTMLElement, number>();
  const settle = (cell: HTMLElement) => {
    clearInterval(timers.get(cell));
    timers.delete(cell);
  };
  return {
    show: (text) => {
      const next = fitted(text, cells.length);
      cells.forEach((cell, i) => {
        const letter = next[i]!;
        settle(cell);
        if (still.matches || cell.textContent === letter) {
          cell.textContent = letter;
          return;
        }
        let left = 3 + (i % 4); // they don't all arrive at once
        const turn = () => {
          left--;
          cell.textContent =
            left > 0 ? LETTERS[Math.floor(Math.random() * LETTERS.length)]! : letter;
          cell.animate?.(
            [
              { transform: 'scaleY(1)' },
              { transform: 'scaleY(0.15)', filter: 'brightness(1.7)' },
              { transform: 'scaleY(1)' },
            ],
            { duration: 90 },
          );
          if (left <= 0) settle(cell);
        };
        timers.set(cell, window.setInterval(turn, TURN + (i % 3) * 12));
      });
    },
    stop: () => cells.forEach(settle),
  };
}
