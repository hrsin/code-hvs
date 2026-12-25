# The home page in Halcyon's own style: design

Status: approved by the owner on 2026-12-25, with all four calls. Plan: `docs/superpowers/plans/2026-12-25-halcyon-page.md`.
Branch: `feat/halcyon-city`.

## Intent

The owner: the experience component, the project info component and the text "don't necessarily complement the 3D scene
and seem like separate entities". Three causes, seen on the running page:

1. **Two styles.** The city is Art Deco: gold, teal, thin Federo lettering, dark glass signs in lit frames. The page
   still wears neon-deck: Chakra Petch, cyan and magenta, frosted white cards by day, dot-matrix buttons.
2. **Said twice.** "Experience" is on the neon sign, the strip and the button. The front project is on the city's panel
   and on the page's card, with two different drawings in two different colours. The large name covers the Herald
   (the statue) and the city's own name sign.
3. **Placed without regard to the scene.** The project card covers the 6-Layer ECU panel and part of Perception. The
   contact card covers part of the desk and the chair.

## Goals

- What the page adds looks made by whoever made the city's signs.
- While the city runs, no fact is visible twice in one section (phone exception: Experience, below).
- At rest, the page covers none of: the Herald, the billboard, a project panel, the car, a skill sign.
- Day, dusk and night all work, at 360, 768, 1280 and 1920 px.

## Non-goals

- The detail pages (`/about`, `/experience`, `/projects`, `/skills`, `/contact`, project pages) and the menu. They share
  tokens with the home page and keep today's look for now. Restyling them is the next piece of work; until then the
  style changes when a visitor clicks through.
- Camera paths, the city's models and its signs. No new facts and no new dependency.

## Anti-goals

- Text that is harder to read than now. Decoration that costs contrast loses.
- Anything that exists only in the 3D scene: every word stays in the page for screen readers.

## Approaches

| Approach | Trade-off |
| --- | --- |
| Restyle only | Quickest. Repeats and overlaps stay. |
| **Restyle, remove repeats, re-place (chosen)** | Fixes all three causes. Needs one small addition to the scene's interface. |
| Everything inside the 3D scene | Blends in most. Form and long text become hard to read, reach and use on phones. |

## The style: a sign plate

One material for everything the page puts on the city, taken from the billboard and the skill signs.

- **Plate:** smoked glass, dark in all three moods, as the city's own signs are. A thin outer line, a gap, a second thin
  line inside it. Two opposite corners cut, as on the billboard. No large radius, no white card by day.
- **Lettering:** Federo for headings, names and button words. IBM Plex Sans for body text and IBM Plex Mono for dates
  and small labels, which the city's signs already use. Federo has one weight: never fake bold, never under 18 px.
- **Colour:** gold is the page's accent and cream its text. Teal is for quiet lines. A project's plate takes that
  project's colour; a skill category's button takes that category's colour on the tree. Cyan and magenta go.
- **Buttons:** small enamel signs: Federo word, double line. Hover lights the line like a lamp coming on;
  focus-visible has an outer ring; pressed sinks 1 px; busy and disabled dim.
- **Mood:** the plate's lines are unlit metal by day and lit by dusk and night, following `data-mood`.

New values are custom properties in `src/ui/city/styles.css`, the city's own token set. They get new names, scoped to
the home page's overlay, so the detail pages do not change. Starting values from the scene's materials:
gold `#eebf62`, brass `#b9822c`, cream `#f7f4ee`, glass `#061418`. The contrast test decides the final ones.

## Section by section (wide screens)

```
ARRIVAL                                  EXPERIENCE
 Mumbai, India                                            [ billboard ]
 Harshvardhan          (Herald,
 Singh                  clear)
 Software Engineer - ...                  +------------------------------+
 I build fast, reliable ...               | Real-time systems, data ...  |
 [About me] [Fly the city]                | [Full history]               |
                                          +------------------------------+

PROJECTS                                 CONTACT
   [ECU] [Perception] [LAP] [Verse]        |  pane   |  Herald    |
               ( car )                     | +-----+ |            |
          +---------------------+          | | form| |            |
          | <  3 of 5  >  [Open]|          | +-----+ |  desk      |
          +---------------------+
```

- **Arrival.** The name in Federo on two lines, ending left of the Herald (at most about 45% of the width). It stays
  because the city's own sign is too small to read from here. Solid letters, no outlined word. Role line in one accent.
  The haze behind the text shrinks to the text's own area.
- **Experience.** One small plate, bottom left: the existing sentence and a "Full history" button. The number and the
  word "Experience" are no longer shown, since the sign says it.
- **Projects.** The heading plate and the large card go. One slim plate on the floor in front of the turntable, centred
  under the front panel: previous, "3 of 5", next, "Open project", and a quieter "All projects" link. It takes the front
  project's colour as the arc turns. Clicking a panel still opens its project.
- **Skills.** The strip becomes a row of small signs: All and the five categories, each in its colour, and
  "All skills". The heading is no longer shown.
- **Contact** (changed later, see ADR-101: a small plate opens the form in the left window). The form is a glass pane between two window bars, left of the Herald: heading, email address, form,
  links. It covers the desk's left monitor; the other two, the desk and the Herald stay clear. "Transmit" becomes an
  enamel button like the rest. Where the space between the bars is under 320 px, it keeps to
  the right-hand bar and reaches over the left one, 340 px wide (added with the plan: at 1280 px the space is 302 px).
  On short windows the pane scrolls inside itself, as the card does now. Errors and the sent message keep their places.
- **Around them.** The name plate, section rail, day switch, "Fly the city", "Photo", their two panels and the status
  line get the same lines, lettering and colours. Their places and behaviour stay.

## Narrow screens (under 760 px, or portrait)

- **Projects:** the front panel is readable, so the slim plate replaces the card here too.
- **Experience:** only the middle sign fits, so the three roles stay as text: one plate with three short rows and the
  button, in place of three cards. The large heading goes, which uncovers more of the billboard.
- **Skills and Contact:** one plate along the bottom, as now. Fields stay at 16 px and touch targets at 44 px.

## Without 3D

The still pictures keep all the content, project drawings included, as they do today. Only the style changes.

## How a plate finds its place

- The scene reports, each frame, where two things are on the page in pixels: the foot of the front project panel, and
  the space between the two window bars. This goes into `FrameInfo` as an optional field, so nothing that uses it now
  changes. The scene already does the same sum for its hover labels (`engine/picker.ts`).
- The page writes these to CSS custom properties through `useSceneFrame`, without re-rendering, and clamps them so a
  plate never leaves the window or meets the menu tab.
- Because the values follow the camera, those two plates move with its slight sway. The other plates use
  `FrameInfo.shift`, which exists and is always 0 today, limited to about 6 px.
- Reduced motion: placed once, no sway. Fields never move while one has the focus.

- The skill categories' colours live beside the tree's three.js code (`marks/skills.ts`), which the page must not load.
  They move to a small file of their own that both read, so there is one list.

## Accessibility

- Headings that are no longer shown stay in the page, visually hidden, with the same levels and labels.
- The front project's name, text and result are announced when a visitor turns the arc with the buttons, but not when
  the arc turns by itself.
- Contrast as in CLAUDE.md §4, measured by `contrast.spec.ts` in all three moods. Button words become real text, so the
  home page's buttons are measured for the first time.

## My calls, for the owner to check

1. The dot-matrix buttons leave the home page. They were enlarged recently (ADR-094), but they are the element
   furthest from the city's style. Their code stays in the repository.
2. Panels can no longer be dragged aside on the home page: they no longer cover anything worth moving them for.
3. The moving project drawing is no longer on the home page while the city runs, as the city's panel has its own.
4. The menu waits for the detail pages, because it is the same on every page.

## Order of work

Each step is one commit and leaves the page working.

1. The plate, lettering, colours and button, with the interface elements around the sections.
2. Arrival.
3. Experience and Skills, wide and narrow.
4. The scene's reported places, with unit tests; then Projects.
5. Contact.
6. Mood lighting and sway; full check at four widths and three moods.

## Tests

- Unit: the place on the page from a point and a camera; clamping; nothing reported while the camera is in flight.
- Browser: the projects plate overlaps no panel at 1280 and 1920 px; next and previous change its name and colour; the
  form can be filled in and sent in the new pane; hidden headings are still in the accessibility tree.
- Existing contrast, accessibility, responsive and scene tests pass, updated where they name removed elements.

## Left to the builder

Exact spacing, line weights, the final colours within the contrast limits, and file names. Files stay under about 250
lines, so the new styles go in files of their own. The decision is recorded as ADR-099 with the first step.
