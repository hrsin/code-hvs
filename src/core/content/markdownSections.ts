/**
 * A project write-up as plain `{ title, body }` sections, for the city's project page. Paragraphs
 * that are questions for the owner, code blocks (diagrams) and empty sections are left out.
 */
import { isTodoText } from './markdown/todoOwner';

const plain = (text: string): string =>
  text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, '$1')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

export function markdownSections(markdown: string): { title: string; body: string }[] {
  return markdown
    .replace(/\r\n/g, '\n')
    .replace(/^```[\s\S]*?^```$/gm, '')
    .split(/^## +/m)
    .slice(1)
    .map((part) => {
      const [title = '', ...rest] = part.split('\n');
      const body = rest
        .join('\n')
        .split(/\n{2,}/)
        .filter((p) => p.trim() && !isTodoText(p))
        .map(plain)
        .join(' ');
      return { title: title.trim(), body };
    })
    .filter((s) => s.body !== '');
}
