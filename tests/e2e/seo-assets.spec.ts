/**
 * Icons, web manifest, theme colour, robots and the 404 (phase 10 T6, ADR-046). Everything here is
 * generated from the tokens and content at build time; these checks read what ships.
 */
import { expect, test } from './fixtures';

const pngSize = (buf: Buffer) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
const PNG_MAGIC = '89504e470d0a1a0a';

test('every page links the icons, the manifest and theme-color #07080B', async ({ page }) => {
  for (const path of ['/', '/projects/six-layer-ecu', '/contact', '/no-such-page']) {
    await page.goto(path);
    const head = await page.evaluate(() => {
      const attr = (sel: string, a: string) => document.querySelector(sel)?.getAttribute(a);
      return {
        theme: attr('meta[name="theme-color"]', 'content'),
        manifest: attr('link[rel="manifest"]', 'href'),
        svg: attr('link[rel="icon"][type="image/svg+xml"]', 'href'),
        ico: attr('link[rel="icon"][sizes="32x32"]', 'href'),
        touch: attr('link[rel="apple-touch-icon"]', 'href'),
      };
    });
    expect(head, path).toEqual({
      theme: '#07080B',
      manifest: '/manifest.webmanifest',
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
    theme_color: '#07080B',
    background_color: '#07080B',
  });
  expect(m.name).toMatch(/Harshvardhan Singh/);
  expect(m.icons.map((i) => i.purpose).sort()).toEqual(['any', 'any', 'maskable']);
  for (const icon of [...m.icons, { src: '/apple-touch-icon.png', sizes: '180x180' }]) {
    const img = await request.get(icon.src);
    expect(img.status(), icon.src).toBe(200);
    const buf = await img.body();
    expect(buf.subarray(0, 8).toString('hex'), icon.src).toBe(PNG_MAGIC);
    expect(pngSize(buf).join('x'), icon.src).toBe(icon.sizes);
  }
});

test('favicons: an SVG with the text as paths, and an ICO holding 16/32/48 PNGs', async ({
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
  expect(robots).toMatch(/^Sitemap: https:\/\/code-hvs\.com\/sitemap-index\.xml$/m);
  expect(robots).not.toMatch(/placeholder/i);
});

test('404: themed "signal lost" page on the notFound waypoint, noindex, no canonical', async ({
  page,
}) => {
  const res = await page.goto('/projects/no-such-project');
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle('Signal lost · Harshvardhan Singh');
  await expect(page.locator('h1')).toHaveText('Signal lost');
  await expect(page.locator('html')).toHaveAttribute('data-waypoint', 'notFound');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Return to base' })).toHaveAttribute('href', '/');
  // Reached by a client-side navigation too: the URL says `projects`, the page says `notFound`.
  await page.goto('/');
  await page.evaluate(() => {
    const a = Object.assign(document.createElement('a'), { href: '/projects/typo', id: 'typo' });
    a.textContent = 'typo';
    document.querySelector('main')!.append(a);
  });
  await page.click('#typo');
  await expect(page.locator('h1')).toHaveText('Signal lost');
  await expect(page.locator('html')).toHaveAttribute('data-waypoint', 'notFound');
  await expect(page.locator('[data-scene-root]')).toHaveAttribute('data-scene-dim', 'false');
});
