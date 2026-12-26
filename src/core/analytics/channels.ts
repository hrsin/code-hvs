/**
 * Traffic channels (ADR-079): each visit gets one channel. A UTM tag wins over the referrer, so a
 * tagged link (`?utm_source=resume`) says where the visitor really came from even when the
 * browser sends no referrer (PDF viewers, mail apps and messengers usually don't).
 */
export const CHANNELS = [
  'linkedin',
  'github',
  'resume',
  'email',
  'search',
  'social',
  'campaign',
  'referral',
  'direct',
] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_NAMES: Record<Channel, string> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  resume: 'Resume',
  email: 'Email',
  search: 'Search',
  social: 'Social',
  campaign: 'Other tagged links',
  referral: 'Other sites',
  direct: 'Direct',
};

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|startpage|kagi)\./;
const SEARCH_BRAVE = /^search\.brave\.com$/;
const SOCIAL =
  /(^|\.)(t\.co|x\.com|twitter\.com|facebook\.com|instagram\.com|reddit\.com|youtube\.com|threads\.net|bsky\.app|mastodon\.social|news\.ycombinator\.com)$/;
const MAIL = /(^|\.)(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com|proton\.me)$/;

function fromSource(source: string, medium: string | undefined): Channel {
  if (/linkedin|lnkd/.test(source)) return 'linkedin';
  if (/github/.test(source)) return 'github';
  if (/resume|^cv$/.test(source)) return 'resume';
  if (/mail|newsletter/.test(source) || medium === 'email') return 'email';
  if (/google|bing|duckduckgo|search/.test(source)) return 'search';
  if (medium === 'social') return 'social';
  return 'campaign';
}

function fromHost(host: string): Channel {
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(host)) return 'linkedin';
  if (/(^|\.)github\.(com|io)$/.test(host)) return 'github';
  if (SEARCH.test(host) || SEARCH_BRAVE.test(host)) return 'search';
  if (SOCIAL.test(host)) return 'social';
  if (MAIL.test(host)) return 'email';
  return 'referral';
}

export function channelOf(
  utm: { source: string; medium?: string } | undefined,
  refHost: string | undefined,
): Channel {
  if (utm?.source) return fromSource(utm.source, utm.medium);
  if (refHost) return fromHost(refHost);
  return 'direct';
}

/** `linkedin` or `linkedin / spring-outreach`: how a tagged visit is listed. */
export function campaignKey(utm: { source: string; campaign?: string }): string {
  return utm.campaign ? `${utm.source} / ${utm.campaign}` : utm.source;
}

export const channelName = (key: string): string =>
  (CHANNEL_NAMES as Record<string, string>)[key] ?? key;
