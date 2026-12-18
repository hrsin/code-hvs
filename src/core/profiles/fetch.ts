/** Shared fetch rules for profile readers (ADR-076): one User-Agent, an 8 s limit, short errors. */
export type Fetch = typeof fetch;

/** A reason that is short and safe to show on the lab page. */
export class ProfileFetchError extends Error {
  override name = 'ProfileFetchError';
}

export const FETCH_TIMEOUT_MS = 8000;
const HEADERS = { 'User-Agent': 'code-hvs-lab' };

export async function getResponse(
  f: Fetch,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  let res: Response;
  try {
    res = await f(url, {
      ...init,
      headers: { ...HEADERS, ...(init.headers as Record<string, string> | undefined) },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new ProfileFetchError(`No answer from ${new URL(url).host}`);
  }
  if (!res.ok) throw new ProfileFetchError(`${new URL(url).host} answered ${res.status}`);
  return res;
}

export async function getJson(f: Fetch, url: string, init?: RequestInit): Promise<unknown> {
  const res = await getResponse(f, url, init);
  try {
    return JSON.parse(await res.text());
  } catch {
    throw new ProfileFetchError(`${new URL(url).host} sent something other than JSON`);
  }
}

export const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/**
 * Like `getJson`, but a non-OK answer that still carries a JSON body is returned with its status,
 * so a reader can use the API's own reason (Codeforces and Stack Exchange answer 400 with one).
 */
export async function getJsonAnyStatus(
  f: Fetch,
  url: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; body: unknown }> {
  let res: Response;
  try {
    res = await f(url, {
      ...init,
      headers: { ...HEADERS, ...(init.headers as Record<string, string> | undefined) },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new ProfileFetchError(`No answer from ${new URL(url).host}`);
  }
  let body: unknown = null;
  try {
    body = JSON.parse(await res.text());
  } catch {
    if (res.ok) throw new ProfileFetchError(`${new URL(url).host} sent something other than JSON`);
  }
  if (!res.ok && body === null)
    throw new ProfileFetchError(`${new URL(url).host} answered ${res.status}`);
  return { ok: res.ok, status: res.status, body };
}
