/**
 * Final screen pass, run after OutputPass (display-space colours): optional bloom add,
 * radial chromatic aberration, vignette and animated film grain in one fullscreen draw.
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
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    void main() {
      vec2 fromCentre = vUv - 0.5;
      vec2 shift = fromCentre * uAberration;
      vec3 color;
      color.r = texture2D(tDiffuse, vUv + shift).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - shift).b;

      float vig = smoothstep(0.85, 0.2, length(fromCentre) * 1.25);
      color *= mix(1.0, vig, uVignette);

      float n = hash(vUv * 1024.0 + fract(uTime * 7.31)) - 0.5;
      color += n * uGrain;

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
