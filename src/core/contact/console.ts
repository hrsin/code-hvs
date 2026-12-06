/**
 * Dev provider: "sends" by logging the formatted email, so the whole form can be exercised with
 * no account. Only chosen when there is no API key and the server runs in dev (`chooseProvider`).
 */
import { formatEmail, type ContactProvider } from './provider';

// eslint-disable-next-line no-console -- reason: logging *is* this dev provider's delivery.
export function createConsoleProvider(log: (line: string) => void = console.info): ContactProvider {
  let n = 0;
  return {
    name: 'console',
    async send(message) {
      const email = formatEmail(message);
      const id = `console-${++n}`;
      log(
        `[contact:console] ${id}\nSubject: ${email.subject}\nReply-To: ${email.replyTo}\n\n${email.text}`,
      );
      return { ok: true, id };
    },
  };
}
