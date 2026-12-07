/**
 * The one zod import for `src/core`. Zod 4 probes for `new Function` support to JIT-compile
 * object parsers. Under the site's CSP (no `unsafe-eval`, ADR-054) that probe is blocked and
 * reported as a violation, so turn the JIT off. Parsing stays correct, just interpreted.
 */
import { z } from 'zod';

z.config({ jitless: true });

export { z };
