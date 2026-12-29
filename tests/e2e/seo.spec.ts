/**
 * SEO (phase 08 T7): every sitemap page has a unique templated title, description, canonical
 * and a real 1200×630 OG image; JSON-LD parses; the sitemap lists public pages only.
 */
import { readContent } from '../../scripts/content';
import { expect, test } from './fixtures';

const { profile } = readContent();

const SITE = `https://${profile.domain}`;

async function sitemapPaths(request: import('@playwright/test').APIRequestContext) {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
  const paths: string[] = [];
  for (const map of maps) {
    const xml = await (await request.get(map)).text();
    paths.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!));
  }
  return paths;
}

test('the sitemap lists the public pages only, in canonical form', async ({ request }) => {
  const urls = await sitemapPaths(request);
  const paths = urls.map((u) => new URL(u).pathname).sort();
  expect(paths).toEqual(
    [
      '/',
      '/about',
      '/contact',
      '/experience',
      '/projects',
      '/projects/driverless-perception',
      '/projects/lap-analysis-toolchain',
      '/projects/orion-website',
      '/projects/six-layer-ecu',
      '/projects/verse-job-tracker',
      '/skills',
    ].sort(),
  );
  expect(urls.every((u) => u.startsWith(SITE))).toBe(true);
  // the day each page last changed, not the day of the build: they are not all the same
  const xml = await (await request.get('/sitemap-0.xml')).text();
  const days = [...xml.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]!);
  expect(days).toHaveLength(paths.length);
  expect(new Set(days).size).toBeGreaterThan(1);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Disallow: \/lab/);
});

test('/sitemap.xml leads to the sitemap', async ({ request }) => {
  const res = await request.get('/sitemap.xml', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/sitemap-index.xml');
});

test('the HTML of every page has one h1 and no heading twice', async ({ request }) => {
  for (const url of await sitemapPaths(request)) {
    const path = new URL(url).pathname;
    const html = await (await request.get(path)).text();
    expect(html.match(/<h1[\s>]/g), path).toHaveLength(1);
    const headings = [...html.matchAll(/<h([1-6])[^>]*>(.*?)<\/h\1>/gs)].map((m) =>
      m[2]!.replace(/<[^>]+>/g, '').trim(),
    );
    expect(new Set(headings).size, `${path}: ${headings.join(' | ')}`).toBe(headings.length);
  }
});

test('every page has a unique title, description, canonical and a real OG image', async ({
  page,
  request,
}) => {
  test.slow();
  const urls = await sitemapPaths(request);
  const seen = {
    title: new Set<string>(),
    description: new Set<string>(),
    image: new Set<string>(),
  };
  for (const url of urls) {
    const path = new URL(url).pathname;
    await page.goto(path);
    const head = await page.evaluate(() => {
      const meta = (sel: string) => document.querySelector(sel)?.getAttribute('content') ?? '';
      return {
        title: document.title,
        description: meta('meta[name="description"]'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
        ogTitle: meta('meta[property="og:title"]'),
        ogImage: meta('meta[property="og:image"]'),
        twitterCard: meta('meta[name="twitter:card"]'),
        twitterImage: meta('meta[name="twitter:image"]'),
        robots: meta('meta[name="robots"]'),
      };
    });
    expect(head.title, path).toMatch(/Harshvardhan Singh/);
    if (path !== '/') expect(head.title, path).toMatch(/ · Harshvardhan Singh$/);
    expect(head.canonical, path).toBe(url);
    expect(head.ogTitle).toBe(head.title);
    expect(head.twitterCard).toBe('summary_large_image');
    expect(head.twitterImage).toBe(head.ogImage);
    expect(head.robots, path).toBe('');
    for (const k of ['title', 'description', 'image'] as const) {
      const v = k === 'image' ? head.ogImage : head[k];
      expect(seen[k].has(v), `${k} repeated on ${path}: ${v}`).toBe(false);
      seen[k].add(v);
    }
    const img = await request.get(new URL(head.ogImage).pathname);
    expect(img.status(), head.ogImage).toBe(200);
    expect(img.headers()['content-type']).toBe('image/png');
    const buf = await img.body();
    // PNG IHDR: width and height, big-endian, at bytes 16 and 20.
    expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], head.ogImage).toEqual([1200, 630]);
  }
});

test('JSON-LD: the Person and the site on the home page, the profile on About, a CreativeWork on each project', async ({
  page,
}) => {
  const ld = async () =>
    page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((e) => JSON.parse(e.textContent!)));
  await page.goto('/');
  const [person, website] = await ld();
  expect(website).toMatchObject({
    '@type': 'WebSite',
    name: 'Harshvardhan Singh',
    url: `${SITE}/`,
  });
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    'content',
    'Harshvardhan Singh',
  );
  expect(person).toMatchObject({
    '@type': 'Person',
    name: 'Harshvardhan Singh',
    sameAs: ['https://github.com/hrsin', 'https://www.linkedin.com/in/harshvsingh2027'],
  });
  await page.goto('/about');
  const [about] = await ld();
  expect(about).toMatchObject({
    '@type': 'ProfilePage',
    mainEntity: { '@id': `${SITE}/#person`, name: 'Harshvardhan Singh' },
  });
  await page.goto('/projects/six-layer-ecu');
  const [work] = await ld();
  expect(work).toMatchObject({
    '@type': 'CreativeWork',
    name: 'Custom 6-Layer Mixed-Signal ECU',
    url: `${SITE}/projects/six-layer-ecu`,
    image: `${SITE}/og/project/six-layer-ecu.png`,
    author: { '@id': `${SITE}/#person` },
  });
  await page.goto('/skills');
  expect(await ld()).toEqual([]);
});

test.describe('private pages', () => {
  test.use({ labSession: true }); // /lab itself, not its login redirect
  test('say noindex', async ({ page }) => {
    for (const path of ['/lab', '/does-not-exist']) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
      );
    }
  });
});
