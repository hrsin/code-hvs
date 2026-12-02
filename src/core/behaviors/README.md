# `src/core/behaviors/`

Interactive enhancements (magnetic, glitch, scramble, tilt, ripple, reveal, counter, parallax, cursorLabel, sound). Each exports `name` and `attach(el, opts): () => void`, and is discovered via `data-behavior` by one initializer. Imports only `src/core/**`.
