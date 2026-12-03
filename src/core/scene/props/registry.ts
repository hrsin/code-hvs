/**
 * The one list of interactive scene objects (Brief §4, §7.4). Props look up their label and
 * route here, and the DOM "Scene objects" mirror is rendered from the same function, so the
 * keyboard / screen-reader path can never drift from what the 3D scene offers.
 * Three-free: the UI imports it at build time.
 */
import type { SceneProp } from '@core/content/types';
import type { InteractiveInfo, SceneData, SceneFlags } from '../types';

export interface SceneObject extends InteractiveInfo {
  /** The §4 prop this object belongs to (billboards share `billboard`). */
  prop: SceneProp;
  /** Mirror text for screen readers: what it is and where the link goes. */
  description: string;
  route: string;
}

/**
 * The scene object a piece of content points at: its `sceneProp`, except billboards, which are
 * one object per featured project (`billboard-<slug>`). Undefined when there is no prop.
 */
export function sceneObjectId(prop: SceneProp | undefined, slug: string): string | undefined {
  if (!prop) return undefined;
  return prop === 'billboard' ? `billboard-${slug}` : prop;
}

/** Where the singularity leads without the lab teaser: no route, the UI shows a toast. */
export const SINGULARITY_TOAST = 'AI lab: coming online';

export function sceneObjects(data: SceneData, flags: SceneFlags): SceneObject[] {
  const fixed: SceneObject[] = [
    {
      id: 'workstation',
      prop: 'workstation',
      label: 'Workstation: skills',
      description: 'The command-deck workstation. Opens the skills page.',
      route: '/skills',
    },
    {
      id: 'orion-ev',
      prop: 'orion-ev',
      label: 'Orion Racing India: 3 roles',
      description: 'The Formula Student EV on its hover-pad. Opens the experience page.',
      route: '/experience',
    },
    {
      id: 'lidar-scanner',
      prop: 'lidar-scanner',
      label: 'Driverless perception: LiDAR scan',
      description: 'The LiDAR unit sweeping the street. Opens the driverless perception project.',
      route: '/projects/driverless-perception',
    },
    {
      id: 'pcb-tower',
      prop: 'pcb-tower',
      label: '6-layer ECU: PCB tower',
      description: 'The tower with a glowing circuit-board facade. Opens the 6-layer ECU project.',
      route: '/projects/six-layer-ecu',
    },
    {
      id: 'can-stream',
      prop: 'can-stream',
      label: 'CAN data streams: lap analysis',
      description:
        'CAN-frame packets flowing between buildings. Opens the lap-analysis toolchain project.',
      route: '/projects/lap-analysis-toolchain',
    },
    {
      id: 'battery-tower',
      prop: 'battery-tower',
      label: 'Battery cells: BMS firmware',
      description: 'The battery-cell skyscraper. Opens the BMS role on the experience page.',
      route: '/experience#bms',
    },
    {
      id: 'trophy',
      prop: 'trophy',
      label: 'Best Firmware · FB 2026',
      description: 'The trophy hologram on the desk. Opens achievements on the experience page.',
      route: '/experience#achievements',
    },
  ];
  const billboards: SceneObject[] = data.billboards.map((b) => ({
    id: `billboard-${b.slug}`,
    prop: 'billboard',
    label: `${b.title}: ${b.detail}`,
    description: `Holographic billboard for ${b.title}. Opens the project page.`,
    route: b.route,
  }));
  const singularity: SceneObject = flags.labTeaser
    ? {
        id: 'singularity',
        prop: 'singularity',
        label: 'AI lab',
        description: 'The ringed singularity in the sky. Opens the AI lab.',
        route: '/lab',
      }
    : {
        id: 'singularity',
        prop: 'singularity',
        label: SINGULARITY_TOAST,
        description: 'The ringed singularity in the sky. The AI lab is coming online.',
        route: '',
      };
  return [...fixed, ...billboards, singularity];
}

/** Lookup for props: label and route of one object. */
export function sceneObject(id: string, data: SceneData, flags: SceneFlags): SceneObject {
  const o = sceneObjects(data, flags).find((x) => x.id === id);
  if (!o) throw new Error(`Unknown scene object: ${id}`);
  return o;
}
