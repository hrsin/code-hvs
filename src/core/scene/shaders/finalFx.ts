/**
 * Final screen pass, run after OutputPass (display-space colours): gravitational lensing
 * around the singularity (high tier), radial chromatic aberration, vignette and animated film
 * grain in one fullscreen draw.
 * Strengths come from the theme; 0 disables an effect at no extra cost beyond the ALU.
 */
export const FinalFxShader = {
  name: 'FinalFxShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.04 },
    uAberration: { value: 0 },
    /** xy = centre (uv), z = horizon radius (screen-height units), w = strength (0 = off). */
    uLens: { value: [0.5, 0.5, 0, 0] as number[] },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform vec4 uLens;
    uniform float uAspect;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    // Background light bends around the horizon: sample closer to the centre (r - rs²/r).
    vec2 lens(vec2 uv) {
      if (uLens.w <= 0.0) return uv;
      vec2 d = uv - uLens.xy;
      d.x *= uAspect;
      float r = max(length(d), 1e-4);
      float rs = uLens.z;
      // Zero inside the horizon (it stays black), strongest just outside it, gone by ~7 rs.
      float bend = uLens.w * rs * rs / max(r, rs) * smoothstep(rs * 7.0, rs * 1.6, r)
        * smoothstep(rs * 0.98, rs * 1.25, r);
      vec2 dir = d / r;
      dir.x /= uAspect;
      return uv - dir * bend;
    }

    void main() {
      vec2 uv = lens(vUv);
      vec2 fromCentre = vUv - 0.5;
      vec2 shift = fromCentre * uAberration;
      vec3 color;
      color.r = texture2D(tDiffuse, uv + shift).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - shift).b;

      float vig = smoothstep(0.85, 0.2, length(fromCentre) * 1.25);
      color *= mix(1.0, vig, uVignette);

      float n = hash(vUv * 1024.0 + fract(uTime * 7.31)) - 0.5;
      color += n * uGrain;

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
