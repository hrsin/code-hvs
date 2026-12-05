// The /lab/login rate limiter. It lives in a module, not the page: an Astro page's frontmatter
// runs on every request, so a limiter created there would forget each try at once. One per
// function instance (see the limiter's note on scale, ADR-030).
import { createRateLimiter } from '@core/contact/rateLimit';
import { LOGIN_RATE_LIMIT } from '@core/lab/access';

export const loginLimiter = createRateLimiter(LOGIN_RATE_LIMIT);
