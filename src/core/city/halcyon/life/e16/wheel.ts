import { Geo } from './geo';
import { ALU, BLK, GOLD, RUB } from './pieces';

/** Tyre, rim, three-spoke centre and drilled disc, with the axle along x and the outer face towards +x. */
export function wheel(g: Geo): void {
  g.lathe(
    [
      [0.126, -0.088],
      [0.15, -0.096],
      [0.2, -0.099],
      [0.222, -0.09],
      [0.2335, -0.076],
      [0.235, -0.04],
      [0.235, 0.04],
      [0.2335, 0.076],
      [0.222, 0.09],
      [0.2, 0.099],
      [0.15, 0.096],
      [0.126, 0.088],
    ],
    56,
    0,
    0,
    0,
    { ...RUB, rz: Math.PI / 2 },
  );
  g.lathe(
    [
      [0.127, 0.086],
      [0.127, -0.086],
      [0.12, -0.084],
      [0.114, -0.06],
      [0.108, 0.0],
      [0.114, 0.06],
      [0.12, 0.084],
      [0.127, 0.086],
    ],
    40,
    0,
    0,
    0,
    { color: 0x1a1b1c, rough: 0.3, metal: 0.7, rz: Math.PI / 2 },
  );
  for (let i = 0; i < 3; i++) {
    const an = (i / 3) * 6.283;
    g.push(0.06, 0, 0, 0, an);
    g.extrude(
      [
        [-0.03, 0.02],
        [0.03, 0.02],
        [0.024, 0.075],
        [0.042, 0.118],
        [-0.042, 0.118],
        [-0.024, 0.075],
      ],
      0.014,
      0,
      0,
      0,
      { color: 0x1c1d1f, rough: 0.28, metal: 0.7, ry: Math.PI / 2 },
      0.002,
    );
    g.pop();
  }
  g.cyl(0.032, 0.036, 0.03, 20, 0.068, 0, 0, {
    color: 0xd9284a,
    rough: 0.25,
    metal: 0.6,
    rz: Math.PI / 2,
  });
  g.cyl(0.014, 0.014, 0.034, 6, 0.074, 0, 0, { ...ALU, rz: Math.PI / 2 });
  g.push(-0.045);
  g.lathe(
    [
      [0.055, -0.003],
      [0.1, -0.003],
      [0.1, 0.003],
      [0.055, 0.003],
    ],
    40,
    0,
    0,
    0,
    { color: 0x77797b, rough: 0.3, metal: 0.95, rz: Math.PI / 2 },
  );
  for (let i = 0; i < 24; i++) {
    const an = (i / 24) * 6.283;
    const r = i % 2 ? 0.07 : 0.086;
    g.cyl(0.0045, 0.0045, 0.0072, 7, 0, Math.cos(an) * r, Math.sin(an) * r, {
      ...BLK,
      rz: Math.PI / 2,
    });
  }
  for (let i = 0; i < 6; i++) {
    const an = (i / 6) * 6.283;
    g.bar(
      [0, Math.cos(an) * 0.025, Math.sin(an) * 0.025],
      [0, Math.cos(an) * 0.06, Math.sin(an) * 0.06],
      0.005,
      ALU,
      6,
    );
  }
  g.pop();
  g.cyl(0.004, 0.005, 0.03, 8, 0.07, 0.112, 0, { ...BLK, rz: Math.PI / 2 });
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * 6.283;
    g.cyl(0.004, 0.004, 0.01, 6, 0.0815, Math.cos(t) * 0.022, Math.sin(t) * 0.022, {
      ...GOLD,
      rz: Math.PI / 2,
    });
  }
}
