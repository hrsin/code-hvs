/**
 * The only place the site reads secrets (ADR-072). Server only, and at request time: Astro refuses
 * `astro:env/server` in browser code, and nothing here is built into a page.
 */
import { getSecret } from 'astro:env/server';
import { readPrivate, type PrivateSettings } from '@core/private/settings';

export const privateSettings = (): PrivateSettings => readPrivate((name) => getSecret(name));
