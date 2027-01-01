/**
 * Icons, web manifest, theme colour, robots and the 404 (phase 10 T6, ADR-046). Everything here is
 * generated from the tokens and content at build time; these checks read what ships.
 */
import { readContent } from '../../scripts/content';
import { expect, test } from './fixtures';

const { profile } = readContent();

const pngSize = (buf: Buffer) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
const PNG_MAGIC = '89504e470d0a1a0a';

test('every page links the icons and the manifest, and colours the browser bar like itself', async ({
  page,
}) => {
  const dark = '#05040a'; // the city opens at dusk, in the night's colours (ADR-134)
  for (const [path, theme] of [
    ['/', dark],
    ['/projects/six-layer-ecu', dark],
    ['/contact', dark],
    ['/no-such-page', dark],
  ] as const) {
    await page.goto(path);
    const head = await page.evaluate(() => {
      const attr = (sel: string, a: string) => document.querySelector(sel)?.getAttribute(a);
      return {
        theme: attr('meta[name="theme-color"]', 'content')?.toLowerCase(),
        manifest: attr('link[rel="manifest"]', 'href'),
        png: attr('link[rel="icon"][type="image/png"]', 'href'), // Google takes no SVG
        pngSize: attr('link[rel="icon"][type="image/png"]', 'sizes'),
        svg: attr('link[rel="icon"][type="image/svg+xml"]', 'href'),
        ico: attr('link[rel="icon"][sizes="32x32"]', 'href'),
        touch: attr('link[rel="apple-touch-icon"]', 'href'),
      };
    });
    expect(head, path).toEqual({
      theme,
      manifest: '/manifest.webmanifest',
      png: '/icons/icon-192.png', // the manifest lists it too, where its real size is checked
      pngSize: '192x192',
      svg: '/favicon.svg',
      ico: '/favicon.ico',
      touch: '/apple-touch-icon.png',
    });
  }
});

test('the manifest parses and every icon it lists is a PNG of the stated size', async ({
  request,
}) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/manifest+json');
  const m = (await res.json()) as {
    name: string;
    short_name: string;
    start_url: string;
    theme_color: string;
    background_color: string;
    icons: { src: string; sizes: string; type: string; purpose: string }[];
  };
  expect(m).toMatchObject({
    short_name: 'HVS',
    start_url: '/',
    theme_color: '#05040A',
    background_color: '#05040A',
  });
  expect(m.name).toMatch(/Harshvardhan Singh/);
  expect(m.icons.map((i) => i.src)).toContain('/icons/icon-192.png');
  expect(m.icons.map((i) => i.purpose).sort()).toEqual(['any', 'any', 'maskable']);
  for (const icon of [...m.icons, { src: '/apple-touch-icon.png', sizes: '180x180' }]) {
    const img = await request.get(icon.src);
    expect(img.status(), icon.src).toBe(200);
    const buf = await img.body();
    expect(buf.subarray(0, 8).toString('hex'), icon.src).toBe(PNG_MAGIC);
    expect(pngSize(buf).join('x'), icon.src).toBe(icon.sizes);
  }
});

test('favicons: an SVG that needs no font, and an ICO holding 16/32/48 PNGs', async ({
  request,
}) => {
  const svg = await (await request.get('/favicon.svg')).text();
  expect(svg).toMatch(/^<svg[^>]+viewBox="0 0 64 64"/);
  expect(svg).not.toMatch(/<text|font-family/); // needs no font to display
  const ico = await (await request.get('/favicon.ico')).body();
  expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
  for (let i = 0; i < 3; i++) {
    const entry = 6 + 16 * i;
    const [len, at] = [ico.readUInt32LE(entry + 8), ico.readUInt32LE(entry + 12)];
    const png = ico.subarray(at, at + len);
    expect(png.subarray(0, 8).toString('hex')).toBe(PNG_MAGIC);
    expect(pngSize(png)).toEqual([ico[entry]!, ico[entry + 1]!]);
  }
  expect([ico[6], ico[22], ico[38]]).toEqual([16, 32, 48]);
});

test('robots.txt: the lab and the API are disallowed; the sitemap is announced', async ({
  request,
}) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).toMatch(/^Disallow: \/lab$/m);
  expect(robots).toMatch(/^Disallow: \/api\/$/m);
  expect(robots.split('\n')).toContain(`Sitemap: https://${profile.domain}/sitemap-index.xml`);
  expect(robots).not.toMatch(/placeholder/i);
});

test('404: themed "signal lost" page, noindex, no canonical', async ({ page }) => {
  expect((await page.request.get('/no-such-page')).status()).toBe(404);
  const res = await page.goto('/projects/no-such-project');
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle('Signal lost · Harshvardhan Singh');
  await expect(page.locator('h1')).toHaveText('Signal lost');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Return to base' })).toHaveAttribute('href', '/');
});
