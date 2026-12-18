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
  LAB_PASSWORD: 'the lab',
  LAB_SECRET: 'the lab',
} as const satisfies Record<string, string | null>;

export type PrivateName = keyof typeof PRIVATE_SETTINGS;
export const PRIVATE_NAMES = Object.keys(PRIVATE_SETTINGS) as PrivateName[];

/** Kept in `.env.local` as the owner's own record. The site never reads these. */
export const PERSONAL_NAMES = ['OWNER_PHONE'] as const;

type Value = string | undefined;
export interface PrivateSettings {
  contact: { apiKey: Value; to: Value; from: Value; force: Value };
  lab: { password: Value; secret: Value };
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
    lab: { password: get('LAB_PASSWORD'), secret: get('LAB_SECRET') },
  };
}
