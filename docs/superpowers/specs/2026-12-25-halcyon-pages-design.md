# The detail pages and the menu in Halcyon's style: design

Status: approved by the owner on 2026-12-25, with all four calls. Plan: `docs/superpowers/plans/2026-12-25-halcyon-pages.md`. Branch: `feat/halcyon-city`.
Follows `2026-12-25-halcyon-page-design.md`, which did the home page and left these for next.

## Intent

The owner: match the other pages to the home page. Today the style changes when a visitor clicks through, because
these pages wear two older looks:

- **About, Experience, Skills, Projects, Contact:** Chakra Petch headings, violet dot-grain drawings, lime markers,
  white plates by day and violet ones by night, and a violet sky until the city is there.
- **The menu:** cyan and magenta light, a red LED sign, frosted glass.

## Goals

- Going from the city to a page, through the menu or a link, feels like staying in one place.
- Everything on these pages keeps its place, its words and what it does: the map, the figures, the tower of roles, the
  helix, the wall and grid of projects, the mast, the form.
- Day, dusk and night all work, at 360, 768, 1280 and 1920 px.
- A project page never scrolls sideways (see "A fault to fix first").

## Non-goals

- New layouts, content or drawings. The private lab, the privacy page and the 404 page, which have their own shell.
- The four small points left over from the home page.

## Anti-goals

- Long text that is harder to read than now. These are reading pages: the style gives way to the words.
- Gold everywhere. It marks headings' accents, what is chosen and what can be pressed, and nothing else.

## Approaches

| Approach | Trade-off |
| --- | --- |
| Change the colours and lettering only | Smallest. White cards, soft buttons and the red LED sign would still look foreign. |
| **Colours, lettering, plates and buttons; same layouts (recommended)** | One look throughout. The drawings follow by themselves, as they read their colours from the page's own settings. |
| Rebuild the pages round the city's scenes | Closest to the city, but remakes pages that were redone days ago and work well. |

## A fault to fix first

On the development server, a project opened from the home page or by its address shows its picture at the wrong size, and
the page can scroll sideways: the rule that sizes the picture is in the Projects page's stylesheet, which is not loaded
then. The built site is not affected, as its bundle happens to bring that stylesheet along (checked on 2026-12-25; an
earlier version of this section thought the live site had the fault). The rule moves to where every page has it, so that
it no longer hangs on how the bundle is cut. This is the first step.

## The style on these pages

- **Plates** are the home page's `Sign`: smoked glass, two lines, cut corners, dark at every time of day. The text in
  them is cream. They are a little more solid here (about 92% instead of 86%), since long text stands on them.
- **Text outside plates** follows the time of day: dark ink on the pale city by day, cream at dusk and by night.
- **Lettering:** Federo for headings, project names and buttons, 18 px or more; IBM Plex Sans for text; IBM Plex Mono
  for dates, tags and labels. Chakra Petch and Geist are no longer used here.
- **Colours:** gold for what is chosen and for accents. The drawings go from violet to the Herald's teal, so that they
  belong to the city and gold still stands out on them. Cyan, magenta, lime and violet go.
- **The sky** shown until the city is there takes the city's own colours for each time of day instead of violet.
- **Buttons** are `SignAction`. "Back to the city" and "Back" too.

## Page by page

- **About.** The map in teal with a gold pin for home. The day-by-day chart, the category bars and the three stories
  follow. "Send me a message" becomes a sign.
- **Experience.** The three large figures in gold dots. The tower stands on a dark plate, and each role takes its
  billboard colour (amber, cyan, rose) for its title, its room and its dates, so the page picks up where the billboard
  left off. The lift is gold.
- **Skills.** The helix in teal grain. Choosing a category lights its beads and its name in that category's colour on
  the city's tree.
- **Projects.** The wall keeps its dark screens, whose edges already have the projects' colours, as the city's panels
  do. Previous, next and "Open project" match the plate under the city's panels. Fields and Wall / Grid are small signs.
- **A project's page.** The ground is the city's dark glass at dusk and by night and a warm pale stone by day, in place of
  black and blue-white. Results stand on plates lined in the project's colour; the facts keep their column.
- **Contact.** The form is the same pane as at home, with the same button. The mast stays, its lamp gold.
- **The strip at the foot** of each page is dark glass with one gold line.

## The menu

- **Shut:** the tab at the right edge is a dark sign, "Menu" in Federo, with a gold line. The strip beside it and the
  scroll bar take the same colours (gold; brass by day).
- **Open:** a dark panel at every time of day, with the double line. Station names in Federo, as written, not in
  capitals. The line, its stops and the train stay, in brass and gold.
- **The LED sign** ("Line 7 > Contact") stays, as a station sign should, but amber on dark glass instead of red on black.
- **Light:** the trails that follow the panel as it opens are gold. The station pointed at lights up in gold; the four
  separate station colours go. Its drawing on the right does the same.

## Accessibility

- Contrast as in CLAUDE.md §4, by day, at dusk and by night. `contrast.spec.ts` covers five of these pages; it gains
  Experience, Skills and the open menu.
- Colour never says something alone: the chosen category, role and field keep their mark or their `aria-pressed`.
- Focus, Escape, "back" and reduced motion work as they do now.

## My calls, for the owner to check

1. **The Ferrofluid buttons go** ("Transmit" and "Send me a message", ADR-082). They are glossy black by day and violet
   by night, and nothing else would look like them. Their code stays in the repository.
2. **The violet drawings become teal.** Violet was chosen for these pages; the Herald's teal takes its place.
3. **Plates are dark by day too,** as at home. By day that makes these pages bolder than their present white cards.
4. **The menu's four station colours become one,** gold.

## Order of work

Each step is one commit and leaves the site working.

1. The project page's picture, with a test.
2. The shared settings, plates, bar, buttons, foot and sky: every page changes together.
3. The menu and the scroll bar.
4. About, with the map and the chart.
5. Experience and Skills.
6. Projects and a project's page.
7. Contact, then a full check at four widths and three times of day, and a review by fresh eyes.

Between steps 2 and 7 some details will not match yet; nothing is broken in the meantime.

## Tests

- New: a project opened by its address, and one opened from the home page, do not scroll sideways. Written first; it
  fails today.
- New: headings on every page are in Federo and buttons are signs. The home page's test that says the opposite of the
  detail pages goes.
- `contrast`, `a11y`, `responsive`, `projects`, `about-page`, `contact` and `city-nav` pass, on Chromium's desktop and
  phone profiles. Firefox and WebKit as far as this computer can run them.

## Left to the builder

The exact teal and stone within the contrast limits, spacing, line weights and file names. Recorded as ADR-104.
