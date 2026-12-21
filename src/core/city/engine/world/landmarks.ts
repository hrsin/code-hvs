import * as THREE from 'three';
import { SITES } from '../layout';
import { createHologram, holoFrame, holoText, HOLO_FONT, type Hologram } from './hologram';
import { experience, identity, skills } from '../../content';
import { COLORS } from '../shared';
import { DESK } from './deck';
import type { Part } from '../types';

// Holographic billboards that tie each section of the page to a place in the city.

export interface Landmarks extends Part {
  holos: Record<'about' | 'projects' | 'skills' | 'contact' | 'hero', Hologram[]>;
}

/** A title's words on lines no wider than `width`, in the font it will be drawn in: two lines at most. */
function wrap(g: CanvasRenderingContext2D, text: string, font: string, width: number): string[] {
  g.font = font;
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  // a third line joins the second: holoText squeezes it to fit
  return lines.length > 2 ? [lines[0]!, lines.slice(1).join(' ')] : lines;
}

export function createLandmarks(): Landmarks {
  const group = new THREE.Group();
  group.name = 'landmarks';
  const holos: Landmarks['holos'] = { hero: [], about: [], projects: [], skills: [], contact: [] };

  // Experience: a giant vertical billboard on the monolith's avenue face.
  const m = SITES.monolith;
  const about = createHologram({
    width: 34,
    height: 58,
    px: 768,
    tint: COLORS.cyan.clone(),
    gain: 1.25,
    glass: true,
    draw(g, w, h) {
      holoText(g, 'EXPERIENCE', 48, 120, 78, { weight: 700 });
      holoText(g, '経歴 · LOG', 52, 168, 30, { mono: true, alpha: 0.7 });
      // the roles alone, newest first, on a rail: as the Experience card beside it
      const top = 270;
      const slot = (h - 150 - top) / experience.length;
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(57, top - 20, 3, slot * (experience.length - 1) + 20);
      experience.forEach((r, i) => {
        const y = top + i * slot;
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.fillRect(50, y - 20, 17, 17);
        holoText(g, r.when.toUpperCase(), 92, y, 26, { mono: true, alpha: 0.7 });
        const lines = wrap(g, r.title, `700 46px ${HOLO_FONT}`, w - 140);
        lines.forEach((l, j) => holoText(g, l, 92, y + 60 + j * 52, 46, { weight: 700 }));
        const below = y + 60 + (lines.length - 1) * 52;
        holoText(g, r.org.toUpperCase(), 92, below + 46, 24, { mono: true, alpha: 0.75 });
        holoText(g, r.tags.join(' · '), 92, below + 86, 22, {
          mono: true,
          alpha: 0.55,
          max: w - 140,
        });
      });
      holoText(g, identity.name.toUpperCase(), 48, h - 50, 30, { mono: true, alpha: 0.6 });
    },
  });
  about.mesh.position.set(m.x - m.w / 2 - 1.5, 150, m.z);
  about.mesh.rotation.y = -Math.PI / 2;
  group.add(about.mesh);
  holos.about.push(about);

  // Projects: none here; the orbit showcase's panels (src/showcase) stand on the car's stage.

  // Skills: a tall banner beside the data tower.
  const dt = SITES.datatower;
  const sk = createHologram({
    width: 22,
    height: 30,
    px: 600,
    tint: new THREE.Color(0.55, 1.1, 0.3),
    gain: 1.3,
    draw(g, w, h) {
      holoFrame(g, w, h);
      holoText(g, 'SKILL TREE', 36, 92, 64, { weight: 700 });
      let y = 170;
      for (const grp of skills) {
        holoText(g, grp.title.toUpperCase(), 36, y, 26, { mono: true, alpha: 0.75 });
        y += 18;
        for (const it of grp.items.slice(0, 2)) {
          y += 34;
          holoText(g, it.name, 36, y, 24, { weight: 500, max: w - 72 });
        }
        y += 44;
      }
    },
  });
  sk.mesh.position.set(dt.x + dt.w / 2 + 6, 150, dt.z - 40);
  sk.mesh.lookAt(new THREE.Vector3(10, 104, -520));
  group.add(sk.mesh);
  holos.skills.push(sk);

  // Contact: an "open channel" sign floating outside the studio glass, off to the right of the desk.
  const ct = createHologram({
    width: 12,
    height: 4.2,
    px: 700,
    tint: COLORS.magenta.clone().multiplyScalar(1.1),
    gain: 1.4,
    draw(g, w, h) {
      holoFrame(g, w, h);
      holoText(g, 'OPEN CHANNEL', 40, 128, 84, { weight: 700, max: w - 80 });
      holoText(g, identity.email.toUpperCase(), 44, h - 44, 28, { mono: true, alpha: 0.8 });
    },
  });
  ct.mesh.position.set(DESK.x + 5.5, DESK.y + 3.2, DESK.z - 18);
  ct.mesh.rotation.y = -0.25;
  group.add(ct.mesh);
  holos.contact.push(ct);

  return {
    object: group,
    holos,
    dispose() {
      Object.values(holos)
        .flat()
        .forEach((h) => h.texture.dispose());
    },
  };
}
