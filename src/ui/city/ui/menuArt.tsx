import type { CSSProperties, ReactNode } from 'react';

// What each word in the menu means, in neon line on a 400 × 400 sheet. The movement is in MetroMenu.css.

const at = (d: number) => ({ '--d': d }) as CSSProperties;
const line = (d: string, delay = 0, className = '') => (
  <path key={d} d={d} pathLength={1} className={`draw ${className}`} style={at(delay)} />
);

export const ART: Record<string, ReactNode> = {
  // a house: its windows light up, its door opens
  hero: (
    <>
      {line('M30 334H370')}
      {line('M262 142V104H288V166', 0.5)}
      {line('M76 214L200 96L324 214', 0.15)}
      {line('M104 188V334M296 188V334', 0.4)}
      {line('M178 334V250H224V334', 0.6)}
      <path className="strike" style={at(1.3)} d="M178 334L150 372H272L224 334" opacity=".6" />
      <path className="door solid" d="M178 250H224V334H178Z" />
      <path className="strike lamp" style={at(0.8)} d="M126 226h32v32h-32z" />
      <path className="strike lamp" style={at(1)} d="M244 226h32v32h-32z" />
      <circle className="strike" style={at(1.1)} cx="200" cy="170" r="16" />
    </>
  ),
  // a pass with a person on it, the path they took and the skills they carry
  about: (
    <>
      {line('M186 0L195 44M214 0L205 44', 0)}
      {line('M188 44H212V76H188Z', 0.1)}
      {line('M84 66H288L316 94V386H112L84 358Z', 0.15)}
      {line('M110 100H206V212H110Z', 0.35)}
      <circle className="draw" style={at(0.5)} pathLength={1} cx="158" cy="142" r="20" />
      {line('M122 212C122 182 140 174 158 174S194 182 194 212', 0.6)}
      <path className="scan" d="M102 210H214" strokeWidth="4" />
      {line('M228 122H290M228 142H276M228 162H284', 0.7)}
      {line('M122 254H278', 0.8)}
      {[122, 200, 278].map((x, i) => (
        <g key={x} className="strike" style={at(1 + i * 0.25)}>
          <path className="lamp" d={`M${x} 245l9 9l-9 9l-9-9z`} />
          <path d={`M${x - 12} 276h24`} />
        </g>
      ))}
      {[107, 159, 211, 263].map((x, i) => (
        <path
          key={x}
          className="strike"
          style={at(1.7 + i * 0.15)}
          d={`M${x} 314h30v30h-30zM${x + 8} 314v-7M${x + 22} 314v-7M${x + 8} 344v7M${x + 22} 344v7M${x + 10} 324h10v10h-10z`}
        />
      ))}
    </>
  ),
  // three of them, dealt out: a circuit board, a lap, a website
  projects: (
    <>
      <g className="card" transform="translate(88 218) rotate(-10)">
        <path className="solid" d="M-66 -92H48L66 -74V92H-48L-66 74Z" />
        <path d="M-18 -44h36v36h-36zM-10 -44v-14h-30v-16M10 -44v-30M18 -32h14v-34M18 -18h28M-18 -32h-30M-18 -18h-18v26M-8 -8v20M8 -8v12h30M-48 42H40M-48 60H10" />
        <path className="runner" pathLength={1} d="M-10 -44v-14h-30v-16" />
        <path className="runner" pathLength={1} d="M8 -8v12h30" />
      </g>
      <g className="card" transform="translate(312 218) rotate(10)">
        <path className="solid" d="M-66 -92H48L66 -74V92H-48L-66 74Z" />
        <path d="M-50 -72H42V16H-50ZM-50 -56H42M-42 -64h4M-32 -64h4M-38 -40H8M-38 -28H-6M-38 -10h22v14h-22zM-6 -10h22v14h-22zM-48 42H40M-48 60H10" />
      </g>
      <g className="card" transform="translate(200 196)">
        <path className="solid" d="M-76 -108H56L76 -88V108H-56L-76 88Z" />
        <path d="M-50 -20C-60 -60 -30 -84 0 -74S30 -50 46 -50S60 -10 40 4S10 -16 -6 -6S-42 12 -50 -20Z" />
        <path
          className="runner"
          pathLength={1}
          d="M-50 -20C-60 -60 -30 -84 0 -74S30 -50 46 -50S60 -10 40 4S10 -16 -6 -6S-42 12 -50 -20Z"
        />
        <path d="M-56 48H52M-56 68H24" />
      </g>
    </>
  ),
  // a letter: written, out of its envelope, sent
  contact: (
    <>
      {line('M70 208L200 134L330 208', 0.2)}
      <g className="letter">
        <path className="solid" d="M104 126H278L296 144V290H104Z" />
        {line('M128 158H220', 1)}
        {line('M128 180H272', 1.2)}
        {line('M128 202H250', 1.4)}
      </g>
      <path className="solid" d="M70 208L200 290L330 208V350H70Z" />
      {line('M70 350L164 268M330 350L236 268', 0.5)}
      <path className="wave" style={at(0)} d="M178 96a32 32 0 0 1 44 0" />
      <path className="wave" style={at(0.2)} d="M160 76a58 58 0 0 1 80 0" />
      <path className="wave" style={at(0.4)} d="M142 56a84 84 0 0 1 116 0" />
    </>
  ),
};
