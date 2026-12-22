// Day or night, as the page and the server both need to know it. The switch itself is src/ui/city/ui/theme.ts.

/** Where the visitor's choice is kept. Nothing kept means day. */
export const THEME_KEY = 'neon-deck:theme';

/** The browser's own bars take the page's ground colour (--ink in styles.css). */
export const THEME_INK = { day: '#eef2f5', night: '#05040a' };
