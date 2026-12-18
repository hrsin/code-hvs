import { expect, it } from 'vitest';
import { recentDays } from '@core/hours/recent';

it('lists the last days, newest first, with totals and blanks for unrecorded days', () => {
  const entries = [
    { day: '2026-12-10', kind: 'coding', hours: 9 }, // before the window
    { day: '2026-12-16', kind: 'coding', hours: 2 },
    { day: '2026-12-16', kind: 'gaming', hours: 1.25 },
    { day: '2026-12-18', kind: 'coding', hours: 0 },
  ];
  expect(recentDays(entries, '2026-12-18', 3)).toEqual([
    { day: '2026-12-18', total: 0, recorded: true },
    { day: '2026-12-17', total: 0, recorded: false },
    { day: '2026-12-16', total: 3.25, recorded: true },
  ]);
});

it('crosses month ends', () => {
  expect(recentDays([], '2026-03-01', 2).map((d) => d.day)).toEqual(['2026-03-01', '2026-02-28']);
});
