/**
 * Every private value the site can use, by name (fix list 6, ADR-072). On this computer they live
 * in one file, `.env.local`; on Vercel the same names are set in the project's settings.
 * Framework-free: the adapter (`src/ui/lib/private.ts`) hands in how to look a name up, and
 * `astro.config.mjs`, the scripts and the tests take the names from here.
 */

/** What stops working when a setting is missing; null = optional. */
export const PRIVATE_SETTINGS = {
  RESEND_API_KEY: 'the contact form',
  CONTACT_TO_EMAIL: 'the contact form',
  CONTACT_FROM_EMAIL: null,
  /** `console` for test runs only; never on the live site. */
  CONTACT_PROVIDER: null,
  /** The old shared password: only until LAB_USER and LAB_PASSWORD_HASH are set. */
  LAB_PASSWORD: null,
  LAB_SECRET: 'the lab',
  LAB_USER: 'the lab',
  /** From `npm run lab-password` (ADR-074). */
  LAB_PASSWORD_HASH: 'the lab',
  /** Google sign-in (ADR-074): all three, or the button stays hidden. */
  LAB_GOOGLE_EMAIL: null,
  GOOGLE_CLIENT_ID: null,
  GOOGLE_CLIENT_SECRET: null,
  /** Neon Postgres for analytics (ADR-075). Without it, events are dropped quietly. */
  DATABASE_URL: null,
  /** Protects the daily analytics rollup route. */
  CRON_SECRET: null,
  /** `1` lets `astro dev` write analytics events to that database (ADR-079); off by default. */
  ANALYTICS_IN_DEV: null,
  /** Optional, for lab profiles (ADR-076): GitHub's own limit instead of the shared one. */
  GITHUB_TOKEN: null,
} as const satisfies Record<string, string | null>;

export type PrivateName = keyof typeof PRIVATE_SETTINGS;
export const PRIVATE_NAMES = Object.keys(PRIVATE_SETTINGS) as PrivateName[];

/** Kept in `.env.local` as the owner's own record. The site never reads these. */
export const PERSONAL_NAMES = ['OWNER_PHONE'] as const;

type Value = string | undefined;
export interface PrivateSettings {
  contact: { apiKey: Value; to: Value; from: Value; force: Value };
  lab: { password: Value; secret: Value; user: Value; passwordHash: Value };
  google: { email: Value; clientId: Value; clientSecret: Value };
  analytics: { databaseUrl: Value; cronSecret: Value; inDev: Value };
  profiles: { githubToken: Value };
}

/** Read them all, typed. A blank line in the file counts as not set. */
export function readPrivate(lookUp: (name: PrivateName) => Value): PrivateSettings {
  const get = (name: PrivateName): Value => {
    const value = lookUp(name);
    return value?.trim() ? value : undefined;
  };
  return {
    contact: {
      apiKey: get('RESEND_API_KEY'),
      to: get('CONTACT_TO_EMAIL'),
      from: get('CONTACT_FROM_EMAIL'),
      force: get('CONTACT_PROVIDER'),
    },
    lab: {
      password: get('LAB_PASSWORD'),
      secret: get('LAB_SECRET'),
      user: get('LAB_USER'),
      passwordHash: get('LAB_PASSWORD_HASH'),
    },
    google: {
      email: get('LAB_GOOGLE_EMAIL'),
      clientId: get('GOOGLE_CLIENT_ID'),
      clientSecret: get('GOOGLE_CLIENT_SECRET'),
    },
    analytics: {
      databaseUrl: get('DATABASE_URL'),
      cronSecret: get('CRON_SECRET'),
      inDev: get('ANALYTICS_IN_DEV'),
    },
    profiles: { githubToken: get('GITHUB_TOKEN') },
  };
}
