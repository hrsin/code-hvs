import { useEffect, useRef, useState } from 'react';
import { Color, SRGBColorSpace } from 'three';
import { readColors, type RGB } from '@core/city/about/shared/color';
import { Picker } from '../shared/Picker';
import type { Pin, Step } from '@core/city/about/map/content';
import '../../ui/sign/sign.css';
import './HomeMap.css';
import { MapScene, type MapColors } from '@core/city/about/map/mapScene';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const RISE_SECONDS = 1.6;

/** how firmly the camera is drawn to its place: it gets there in a little over a second */
const PULL = 16;

/** The longest round distance that fits in `max` pixels. */
function scaleBar(pxPerKm: number, max: number) {
  const km = max / pxPerKm;
  const unit = 10 ** Math.floor(Math.log10(km));
  const round = [5, 2, 1].find((n) => n * unit <= km)! * unit;
  return { km: round, px: round * pxPerKm };
}

const ROLES = {
  land: '--map-land',
  far: '--map-land-far',
  state: '--map-state',
  home: '--map-home',
  homeEdge: '--map-home-edge',
  border: '--map-border',
};
function mapColors(el: HTMLElement): MapColors {
  const read = readColors(el, ROLES);
  const color = (c: RGB) => new Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, SRGBColorSpace);
  return {
    land: color(read.land),
    far: color(read.far),
    state: color(read.state),
    home: color(read.home),
    homeEdge: color(read.homeEdge),
    border: color(read.border),
  };
}

interface Props {
  steps: [Step, Step, Step];
  /** Shown while the cities are too small to tell apart; it stands on the first pin. */
  homeLabel: string;
  /** The places marked once the camera reaches the city. */
  pins: Pin[];
  /** Softer shadows on a pale page. */
  day: boolean;
}

/** A map that stays put while the page scrolls through three turns: country, state, city. The words change beside it. */
export function HomeMap({ steps, homeLabel, pins, day }: Props) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState(0);

  const goTo = (i: number) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = root.current!;
    const box = el.getBoundingClientRect();
    const turn = (box.height - innerHeight) / steps.length;
    el.closest('.about')!.scrollBy({
      top: box.top + (i + 0.4) * turn,
      behavior: calm ? 'auto' : 'smooth',
    });
  };

  useEffect(() => {
    const el = root.current!;
    const stageEl = stage.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    let scene: MapScene;
    try {
      scene = new MapScene(canvas.current!, pins, mapColors(el), day);
    } catch {
      el.dataset.map = 'off'; // no WebGL: the words still tell the story, one under another
      return;
    }

    let raf = 0;
    let last = 0;
    let visible = false;
    let dirty = true;
    let progress = -1;
    let speed = 0;
    let rise = 0;

    /** The place this far down the scroll: a turn for each, and the next one leaves the map. */
    const readScroll = () => {
      const box = el.getBoundingClientRect();
      const turns = (-box.top / Math.max(1, box.height - innerHeight)) * steps.length;
      return clamp(Math.floor(turns), 0, steps.length - 1);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // the words change at once, and the camera flies all the way there however little was scrolled
      const target = readScroll();
      setStop(target);
      let next = target;
      if (!calm.matches && progress >= 0) {
        speed += ((target - progress) * PULL - 2 * Math.sqrt(PULL) * speed) * dt;
        next = progress + speed * dt;
        if (Math.abs(target - next) < 0.0004 && Math.abs(speed) < 0.001) next = target;
      }
      if (next === target) speed = 0;
      const nextRise = calm.matches
        ? 1
        : rise > 0 || el.getBoundingClientRect().top < innerHeight * 0.6
          ? Math.min(1, rise + dt / RISE_SECONDS)
          : 0;

      if (dirty || next !== progress || nextRise !== rise) {
        dirty = false;
        progress = next;
        rise = nextRise;
        const frame = scene.render(progress, rise);
        // One shared label from afar; it hands over to the separate pins on the way to the city.
        const close = clamp((progress - 1.55) / 0.25);
        [...labels.current!.children].forEach((node, i) => {
          const { x, y } = frame.pins[Math.max(0, i - 1)];
          const style = (node as HTMLElement).style;
          style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          style.opacity = String(
            i === 0 ? clamp(rise * 3 - 2) * clamp(1 - close * 2) : clamp(close * 2 - 1),
          );
        });
        const scale = scaleBar(frame.pxPerKm, 140);
        bar.current!.style.width = `${scale.px.toFixed(1)}px`;
        bar.current!.textContent = `${scale.km} km`;
      }
      if (visible) raf = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = stageEl;
      if (!w || !h) return;
      const wide = w >= 800;
      scene.resize(
        w,
        h,
        wide ? { x: 0.36, y: 0.1, w: 0.62, h: 0.84 } : { x: 0.04, y: 0.1, w: 0.92, h: 0.48 },
      );
      dirty = true;
    });
    resize.observe(stageEl);

    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      visible = entry.isIntersecting;
      if (visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    seen.observe(stageEl);

    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
      scene.dispose();
    };
  }, [pins, day, steps.length]);

  return (
    <section className="home-map" ref={root}>
      <div className="home-map__stage" ref={stage}>
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={labels} aria-hidden="true">
          <div className="home-map__pin">
            <span>{homeLabel}</span>
          </div>
          {pins.map((pin) => (
            <div className="home-map__pin" data-side={pin.side} key={pin.place}>
              <span>
                {pin.place}
                <small>{pin.note}</small>
              </span>
            </div>
          ))}
        </div>
        <div className="home-map__steps">
          {/* what the words stand on where they lie over the map: on narrow screens */}
          <div className="home-map__card sign" aria-hidden="true" />
          {steps.map((step, i) => (
            <div className="home-map__step" key={step.place} data-on={i === stop}>
              <h3>{step.title}</h3>
              {step.text && <p>{step.text}</p>}
            </div>
          ))}
        </div>
        <div className="home-map__scale on-sign" ref={bar} aria-hidden="true" />
        <div className="home-map__picker">
          <Picker
            label="Place on the map"
            titles={steps.map((s) => s.place)}
            value={stop}
            onPick={goTo}
          />
        </div>
      </div>
    </section>
  );
}
