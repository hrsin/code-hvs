/**
 * `npm run lab-password`: asks for the lab password twice, without showing it, and prints the
 * hash to set as LAB_PASSWORD_HASH (fix list 5a, ADR-074). The password itself is never printed
 * or stored. Piped input (one line) is accepted, for scripts and tests.
 */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../src/core/lab/passwordHash.ts';

export const MIN_LENGTH = 12;

/** A refusal message, or null when the two entries can be hashed. */
export function refuse(first: string, second: string): string | null {
  if (first !== second) return 'The two entries differ.';
  if (first.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters.`;
  return null;
}

async function ask(): Promise<[string, string]> {
  const tty = Boolean(process.stdin.isTTY);
  let muted = false;
  const out = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output: out, terminal: tty });
  const lines = rl[Symbol.asyncIterator]();
  const read = async (prompt: string) => {
    if (tty) process.stdout.write(prompt);
    muted = tty;
    const { value } = await lines.next();
    muted = false;
    if (tty) process.stdout.write('\n');
    return typeof value === 'string' ? value : '';
  };
  const first = await read('Lab password: ');
  const second = tty ? await read('Again: ') : first;
  rl.close();
  return [first, second];
}

async function main() {
  const [first, second] = await ask();
  const problem = refuse(first, second);
  if (problem) {
    console.error(`lab-password: ${problem}`);
    process.exit(1);
  }
  console.log(await hashPassword(first));
  console.error('Set this as LAB_PASSWORD_HASH in Vercel and in .env.local.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
