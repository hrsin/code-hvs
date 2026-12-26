import type { CSSProperties, ReactNode } from 'react';

// What is in the tower's rooms: a drawing for each role, by its anchor in `experience` in src/content/content.yaml, 262 by 170.

/** Five boards that come together into one stack, over a long table with five chairs. */
const BOARDS: [x: number, y: number][] = [
  [-62, -34],
  [30, -40],
  [-74, 12],
  [66, -12],
  [0, 0],
];
const Lead = () => (
  <>
    {BOARDS.map(([x, y], i) => (
      <g
        key={i}
        className="tower__board"
        style={{ '--x': `${x}px`, '--y': `${y}px` } as CSSProperties}
      >
        <path className="tower__solid" d={`M124 ${92 - i * 7}h74l-16 20h-74z`} />
      </g>
    ))}
    <path d="M40 136H262M60 136v26M242 136v26" />
    {[70, 108, 146, 184, 222].map((x) => (
      <path key={x} className="tower__solid" d={`M${x} 162v-12h16v12`} />
    ))}
  </>
);

/** A wall of live traces, and the desk they are read from. */
const trace = (row: number) =>
  `M44 ${48 + row * 14}` +
  Array.from(
    { length: 21 },
    (_, i) =>
      `L${44 + i * 10.7} ${(48 + row * 14 + Math.sin(i * (1 + row * 0.43) + row * 2) * 5).toFixed(1)}`,
  ).join('');
const Daq = () => (
  <>
    <path d="M36 34h230v82H36z" />
    {[0, 1, 2, 3, 4].map((r) => (
      <path key={r} className="tower__trace" pathLength={1} d={trace(r)} />
    ))}
    <path d="M96 140H206M106 140v22M196 140v22" />
    <path className="tower__solid" d="M132 126h38v14h-38z" />
  </>
);

/** Racks of cells. */
const Bms = () => (
  <>
    {[0, 1, 2, 3].map((k) => (
      <g key={k}>
        <path d={`M${36 + k * 59} 40h50v122h-50z`} />
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            className="tower__solid"
            x={42 + k * 59 + (i % 2) * 21}
            y={48 + Math.floor(i / 2) * 18}
            width="16"
            height="11"
          />
        ))}
      </g>
    ))}
  </>
);

/** A role with no drawing of its own yet: a desk, a screen and a shelf. */
const Office = () => (
  <>
    <path d="M60 130H190M72 130v32M178 130v32M104 130v-10h36v10M210 162V60h44v102M210 94h44M210 128h44" />
    <path className="tower__solid" d="M84 76h76v44H84z" />
  </>
);

const ROOMS: Record<string, () => ReactNode> = { lead: Lead, daq: Daq, bms: Bms };
export function Room({ of }: { of: string }) {
  const Drawn = ROOMS[of] ?? Office;
  return <Drawn />;
}
