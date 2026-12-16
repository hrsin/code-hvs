// Refreshes the "github" column of the About page's activity data from the public contribution calendar.
// No token needed. Other columns (hours from the tracker) are kept. Usage: npm run github
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../src/content/site/activity.json', import.meta.url);
const site = readFileSync(new URL('../src/content/site/socials.json', import.meta.url), 'utf8');
const user = site.match(/https:\/\/github\.com\/([\w-]+)/)?.[1];
const stop = (why) => {
  console.error(`fetch-github: ${why}. The data file is unchanged.`);
  process.exit(1);
};
if (!user) stop('no GitHub link in src/content/site/socials.json');

const counts = new Map();
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const res = await fetch(`https://github.com/users/${user}/contributions`);
if (!res.ok) stop(`GitHub answered ${res.status}`);
const html = await res.text();
const dates = new Map();
for (const [cell] of html.matchAll(/<td[^>]*data-date[^>]*>/g)) {
  dates.set(cell.match(/ id="([^"]+)"/)?.[1], cell.match(/data-date="([^"]+)"/)[1]);
}
for (const [, id, count] of html.matchAll(
  /<tool-tip[^>]* for="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions?/g,
)) {
  if (dates.has(id))
    counts.set(dates.get(id), count === 'No' ? 0 : Number(count.replaceAll(',', '')));
}
const said = Number(
  html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1].replaceAll(',', ''),
);
const sum = [...counts.values()].reduce((a, b) => a + b, 0);
if (counts.size < 360 || counts.size !== dates.size || sum !== said)
  stop(`could not read the calendar (${counts.size} days, ${sum} of ${said})`);

// the 12 calendar months that end with the last day GitHub knows about
const to = [...counts.keys()].sort().at(-1);
const last = new Date(`${to}T00:00:00Z`);
const from = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - 11, 1);
const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')).days : [];
const rows = new Map(old.map((r) => [r.date, r]));
const days = [];
for (let t = from; t <= last.getTime(); t += 864e5) {
  const date = iso(t);
  days.push({ ...rows.get(date), date, github: counts.get(date) ?? 0 });
}
writeFileSync(
  FILE,
  `{\n  "from": "${days[0].date}",\n  "to": "${to}",\n  "days": [\n${days.map((d) => `    ${JSON.stringify(d)}`).join(',\n')}\n  ]\n}\n`,
);
console.log(
  `fetch-github: ${sum} contributions in the last year; ${days.reduce((a, d) => a + d.github, 0)} from ${days[0].date} to ${to}`,
);
