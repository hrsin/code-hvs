# `src/core/ai/`

"Ask my portfolio" chat (Brief §13, ADR-039), framework-free. The UI is `src/ui/components/AiTerminal.astro`, shown only when the `aiChat` flag is on.

| File            | What                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `types.ts`      | `ChatMessage`, `ChatClient` (`send(messages, { signal }) → AsyncIterable<string>`), `ChatRoute`                                      |
| `chatClient.ts` | `createMockChatClient`: streams a canned reply token by token that only points to matching pages (never states facts); `cannedReply` |
| `chat.ts`       | `createChatController` (history, one stream at a time, stop, clear) and `linkify` (site paths → link segments, no HTML strings)      |
| `routes.ts`     | `buildChatRoutes(projects)`: the pages the mock may cite, from content (public projects + site sections)                             |

A real backend (RAG over `src/content`) is another `ChatClient`; the controller and the UI stay as they are. The full plan (index, `/api/chat`, guardrails, eval set, recorded agent runs, ONNX models) is in `docs/FUTURE_AI.md`; the mock agent timeline and lap-time predictor that once sat in the lab were removed (ADR-081).
