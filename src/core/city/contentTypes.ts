/**
 * The shapes the city reads (panels, holograms, cards and pages). They are neon-deck's own, kept
 * so its components work unchanged; `core/content/cityContent.ts` fills them from `src/content`.
 */

/** What a project card's screen shows; each is drawn in showcase/lib/faces.ts. */
export type Visual =
  | { type: 'board' } // a six-layer circuit board, its layers lifting apart
  | { type: 'lidar' } // the car's view of a coned track, swept by the scanner
  | { type: 'lap' } // a lap being driven over its trace
  | { type: 'pipeline' } // documents scanned, then moved along a board's stages
  | { type: 'site' } // a browser window with the race car in it
  | { type: 'signal' }; // a CAN bus pair on a scope: for a project with no drawing of its own

export interface Detail {
  title: string;
  stack: string[];
  year?: string | undefined;
  role?: string | undefined;
  team?: string | undefined;
  duration?: string | undefined;
  overview: string;
  highlights: { value: string; label: string }[];
  sections: { title: string; body: string }[];
  link?: { label: string; href: string } | undefined;
}

export interface CardProject {
  slug: string;
  /** Short: the card has room for about 18 characters. */
  name: string;
  kind: string;
  tagline: string;
  status?: string | undefined;
  stat?:
    | {
        label: string;
        value: number;
        decimals: number;
        prefix?: string;
        suffix?: string;
        change?: string;
      }
    | undefined;
  visual: Visual;
  /** what the moving drawing of it shows */
  demo?: string | undefined;
  /** #rrggbb, different for each project (palette.ts looks colours up by it). */
  accent: string;
  tags: string[];
  /** The fields the projects page can be narrowed to: "Embedded", "Data"… */
  fields: string[];
  detail: Detail;
}

export interface Role {
  anchor: string;
  when: string;
  title: string;
  org: string;
  text: string;
  /** What was done, a full sentence each: for the About page. */
  work: string[];
  /** The role's skills, each without its bracketed detail: short enough for a tag. */
  tags: string[];
}
export interface Credit {
  when: string;
  title: string;
  text: string;
}
export interface SkillGroup {
  title: string;
  items: { name: string; level?: number }[];
}
export interface Step {
  place: string;
  title: string;
  text?: string | undefined;
}
export interface Pin {
  place: string;
  note: string;
  lon: number;
  lat: number;
  side: 'left' | 'right';
}
export interface Reader {
  who: string;
  text: string;
  link: { label: string; href: string };
}
type TitledText = { title: string; text: string };

/** The site's own wording (`city.copy` in `src/content/content.yaml`). */
export interface CityCopy {
  /** The gates a first visit begins with (ADR-138): what is said of them. */
  gates: { said: string };
  /** The bar of links at the top of the home page (ADR-146). */
  ways: {
    label: string;
    items: { label: string; name?: string | undefined; href: string }[];
  };
  /** Flying: what is said while the 3D city is made ready, and where it may run badly (ADR-147). */
  flying: {
    loading: string;
    failed: string;
    /** By the engine's own names for them. */
    stages: Record<
      'start' | 'plans' | 'steel' | 'towers' | 'sky' | 'lamps' | 'trial' | 'rest',
      string
    >;
    modest: TitledText;
    slow: TitledText;
    anyway: string;
    stay: string;
  };
  panels: {
    contact: string;
    contactLede: string;
  };
  /** The home page's headlines, a line to an entry. */
  headlines: { experience: string[]; projects: string[]; skills: string[]; contact: string[] };
  selectedWork: string;
  about: {
    intro: { text: string; story: string };
    experienceTitle: string;
    strengths: { title: string; items: TitledText[]; tools: string; hint: string };
    activity: { github: TitledText; hours: TitledText; hint: string };
    goodToKnow: { title: string; readers: Reader[] };
    contact: TitledText & { button: string; done: string };
    map: { label: string; steps: Step[]; pins: Pin[] };
  };
  footer: { text: string; link: string };
  projectsPage: TitledText & { more: { title: string; button: string } };
  contactPage: TitledText;
}

export interface CityContent {
  identity: {
    name: string;
    brand: string;
    role: string;
    tagline: string;
    location: string;
    email: string;
    links: { label: string; href: string }[];
  };
  experience: Role[];
  /** How the home page shows them: a card per role, or one card with a timeline. */
  experienceCard: 'cards' | 'timeline';
  /** `short` is the figure's name on the switch that shows it. */
  stats: { value: string; label: string; short: string }[];
  awards: Credit[];
  education: Credit[];
  projects: CardProject[];
  skills: SkillGroup[];
  /** The same groups with the tool belt's skills left in: the city's own signs. */
  allSkills: SkillGroup[];
  toolbelt: string[];
  /** Names short enough to stand beside a strand of the helix. */
  helix: { title: string; skills: { name: string }[] }[];
  copy: CityCopy;
  /** Document titles by path, for moves between pages that don't reload. */
  titles: Record<string, string>;
}

/** The id of the page's JSON block that carries the content. */
export const CITY_CONTENT_ID = 'city-content';
