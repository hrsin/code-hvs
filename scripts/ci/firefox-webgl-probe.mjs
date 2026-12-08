// CI probe (phase 11 T1): which Firefox launch setup gives WebGL2 on a GPU-less runner? Logs only.
import { firefox } from '@playwright/test';
const configs = [
  [
    'headless, force-enabled',
    { headless: true, firefoxUserPrefs: { 'webgl.force-enabled': true } },
  ],
  [
    'headless, force + software webrender',
    {
      headless: true,
      firefoxUserPrefs: { 'webgl.force-enabled': true, 'gfx.webrender.software': true },
    },
  ],
  [
    'headless, force + no out-of-process',
    {
      headless: true,
      firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.out-of-process': false },
    },
  ],
  [
    'headless, force + LIBGL_ALWAYS_SOFTWARE',
    {
      headless: true,
      env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' },
      firefoxUserPrefs: { 'webgl.force-enabled': true },
    },
  ],
  [
    'headed (xvfb), force-enabled',
    { headless: false, firefoxUserPrefs: { 'webgl.force-enabled': true } },
  ],
  ['headed (xvfb), defaults', { headless: false }],
];
for (const [label, opts] of configs) {
  if (!opts.headless && !process.env.DISPLAY) {
    console.log(`${label}: skipped (no DISPLAY)`);
    continue;
  }
  const browser = await firefox.launch(opts);
  const page = await browser.newPage();
  await page.setContent('<canvas></canvas>');
  const r = await page.evaluate(() => {
    const out = {};
    for (const kind of ['webgl2', 'webgl']) {
      const c = document.createElement('canvas');
      let msg = '';
      c.addEventListener('webglcontextcreationerror', (e) => (msg = e.statusMessage));
      const gl = c.getContext(kind);
      out[kind] = gl ? 'OK ' + (gl.getParameter(gl.VERSION) || '') : 'FAIL ' + msg.slice(0, 160);
    }
    return out;
  });
  console.log(`${label}: webgl2=${r.webgl2} | webgl=${r.webgl}`);
  await browser.close();
}
