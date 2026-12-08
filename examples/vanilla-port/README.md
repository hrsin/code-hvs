# vanilla-port

The proof for [docs/PORTING.md](../../docs/PORTING.md): `src/core`, the design tokens and the
component CSS, mounted by plain Vite + TypeScript with no Astro. It renders the 3D scene and a
Button that carries the same `data-behavior="ripple magnetic"` contract as `Button.astro`.

```sh
npm run example:build                                              # part of npm run verify
npx vite preview --config examples/vanilla-port/vite.config.ts     # then open the printed URL
```
