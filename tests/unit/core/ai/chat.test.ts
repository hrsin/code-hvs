import { describe, expect, it } from 'vitest';
import { cannedReply, createMockChatClient, matchRoutes, tokenize } from '@core/ai/chatClient';
import { createChatController, linkify, MAX_QUESTION, type ChatState } from '@core/ai/chat';
import type { ChatClient, ChatRoute } from '@core/ai/types';

const routes: ChatRoute[] = [
  { href: '/projects/six-layer-ecu', label: 'Custom ECU', keywords: ['ecu', 'pcb', 'stm32'] },
  { href: '/skills', label: 'Skills', keywords: ['skills', 'stack'] },
  { href: '/contact', label: 'Contact', keywords: ['contact', 'hire', 'email'] },
];
const instant = { routes, delayMs: 0 };

async function collect(it: AsyncIterable<string>) {
  let out = '';
  for await (const t of it) out += t;
  return out;
}

describe('mock chat client', () => {
  it('matches routes by keyword, best first, at most two', () => {
    expect(matchRoutes('Tell me about the ECU and its PCB', routes).map((r) => r.href)).toEqual([
      '/projects/six-layer-ecu',
    ]);
    expect(matchRoutes('stack? contact?', routes)).toHaveLength(2);
    expect(matchRoutes('weather', routes)).toEqual([]);
  });

  it('only routes: says it is canned and cites pages, never facts', () => {
    const r = cannedReply('what is your stack', routes);
    expect(r).toContain('canned reply');
    expect(r).toContain('Skills: see /skills');
    expect(cannedReply('hello', routes)).toContain('see /projects');
  });

  it('streams the reply token by token; tokens join back to the reply', async () => {
    const client = createMockChatClient(instant);
    const tokens: string[] = [];
    for await (const t of client.send([{ role: 'user', content: 'ecu' }])) tokens.push(t);
    expect(tokens.length).toBeGreaterThan(5);
    expect(tokens.join('')).toBe(cannedReply('ecu', routes));
    expect(tokenize('a  b\nc')).toEqual(['a  ', 'b\n', 'c']);
  });

  it('answers the latest user message', async () => {
    const client = createMockChatClient(instant);
    const out = await collect(
      client.send([
        { role: 'user', content: 'ecu' },
        { role: 'assistant', content: '…' },
        { role: 'user', content: 'how do I contact you' },
      ]),
    );
    expect(out).toContain('/contact');
    expect(out).not.toContain('/projects/six-layer-ecu');
  });

  it('stops quietly when aborted', async () => {
    const ac = new AbortController();
    const client = createMockChatClient({ ...instant, sleep: async () => {} });
    const got: string[] = [];
    for await (const t of client.send([{ role: 'user', content: 'ecu' }], { signal: ac.signal })) {
      got.push(t);
      if (got.length === 2) ac.abort();
    }
    expect(got).toHaveLength(2);
  });
});

describe('chat controller', () => {
  it('keeps history and streams into the last assistant message', async () => {
    const states: ChatState[] = [];
    const chat = createChatController(createMockChatClient(instant), (s) => states.push(s));
    await chat.ask('  ecu  ');
    expect(chat.state.streaming).toBe(false);
    expect(chat.state.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(chat.state.messages[0]!.content).toBe('ecu');
    expect(chat.state.messages[1]!.content).toBe(cannedReply('ecu', routes));
    expect(states.some((s) => s.streaming)).toBe(true);
  });

  it('ignores blank questions and questions while streaming; cuts long ones', async () => {
    const chat = createChatController(createMockChatClient({ ...instant, delayMs: 5 }));
    await chat.ask('   ');
    expect(chat.state.messages).toHaveLength(0);
    const first = chat.ask('ecu');
    await chat.ask('skills');
    await first;
    expect(chat.state.messages.filter((m) => m.role === 'user')).toHaveLength(1);
    await chat.ask('x'.repeat(MAX_QUESTION + 50));
    expect(chat.state.messages.at(-2)!.content).toHaveLength(MAX_QUESTION);
  });

  it('stop marks the reply stopped; clear empties the history', async () => {
    const chat = createChatController(createMockChatClient({ ...instant, delayMs: 5 }));
    const pending = chat.ask('ecu');
    await new Promise((r) => setTimeout(r, 12));
    chat.stop();
    await pending;
    const reply = chat.state.messages[1]!;
    expect(reply.stopped).toBe(true);
    expect(reply.content.length).toBeLessThan(cannedReply('ecu', routes).length);
    chat.clear();
    expect(chat.state.messages).toEqual([]);
  });

  it('a failing client leaves a short error, and the terminal usable', async () => {
    const broken: ChatClient = {
      // eslint-disable-next-line require-yield -- reason: a stream that fails before any token
      async *send() {
        throw new Error('down');
      },
    };
    const chat = createChatController(broken);
    await chat.ask('hi');
    expect(chat.state.messages[1]!.content).toMatch(/went wrong/);
    expect(chat.state.streaming).toBe(false);
  });
});

describe('linkify', () => {
  it('turns standalone site paths into links, keeping the rest as text', () => {
    expect(linkify('Skills: see /skills. Or /experience#bms')).toEqual([
      { text: 'Skills: see ' },
      { text: '/skills', href: '/skills' },
      { text: '. Or ' },
      { text: '/experience#bms', href: '/experience#bms' },
    ]);
  });

  it('never links URLs, protocol-relative paths or mid-word slashes', () => {
    for (const t of ['https://evil.example/x', '//evil.example', 'and/or', 'javascript:/x']) {
      expect(
        linkify(t).some((s) => 'href' in s),
        t,
      ).toBe(false);
    }
  });
});
