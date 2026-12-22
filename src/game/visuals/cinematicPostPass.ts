import { Vector2 } from 'three'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

export interface CinematicPostController {
  pass: ShaderPass
  setResolution(width: number, height: number): void
  setBloodMoon(enabled: boolean): void
  triggerChromaKick(amount: number): void
  update(deltaSeconds: number): void
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new Vector2(1280, 720) },
    uChroma: { value: 0.0 },
    uSharpen: { value: 0.18 },
    uVignette: { value: 0.28 },
    uBloodMoon: { value: 0.0 },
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
    uniform vec2 uResolution;
    uniform float uChroma;
    uniform float uSharpen;
    uniform float uVignette;
    uniform float uBloodMoon;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float distSq = dot(centered, centered);

      // 1. Dynamic Radial Chromatic Aberration on heavy combat impacts (Crit / Parry / Ultimate)
      vec3 col;
      if (uChroma > 0.0005) {
        vec2 offset = centered * uChroma * (0.6 + distSq * 1.8);
        col.r = texture2D(tDiffuse, vUv + offset).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - offset).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // 2. Subtle Unsharp-Mask Micro-Contrast Sharpening (makes normal-mapped flagstones & armor razor crisp)
      if (uSharpen > 0.001) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 blur = (
          texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb +
          texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb
        ) * 0.25;
        col = max(vec3(0.0), col + (col - blur) * uSharpen);
      }

      // 3. Unity-URP Filmic S-Curve Contrast + Cool-Shadow / Warm-Highlight Split-Toning
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = mix(vec3(0.92, 0.96, 1.08), vec3(1.08, 0.88, 0.92), uBloodMoon);
      vec3 highTint = mix(vec3(1.05, 1.01, 0.94), vec3(1.12, 0.92, 0.88), uBloodMoon);
      col *= mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma));

      // Restrained filmic contrast boost + saturation richness
      col = mix(vec3(luma), col, 1.08);
      col = max(vec3(0.0), (col - 0.5) * 1.05 + 0.5);

      // 4. Soft Optical Cinema Vignette
      float vig = 1.0 - smoothstep(0.26, 0.88, distSq * 1.55) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
}

/**
 * Unity-URP inspired cinematic post-processing pass:
 * Filmic split-toning, micro-contrast sharpening, optical vignette, and dynamic combat chromatic aberration.
 */
export function createCinematicPostPass(width: number, height: number): CinematicPostController {
  const pass = new ShaderPass(CinematicGradeShader)
  pass.uniforms.uResolution.value.set(Math.max(1, width), Math.max(1, height))
  let chromaStrength = 0

  return {
    pass,
    setResolution(w, h) {
      pass.uniforms.uResolution.value.set(Math.max(1, w), Math.max(1, h))
    },
    setBloodMoon(enabled) {
      pass.uniforms.uBloodMoon.value = enabled ? 1.0 : 0.0
    },
    triggerChromaKick(amount) {
      chromaStrength = Math.max(chromaStrength, Math.min(0.016, amount))
      pass.uniforms.uChroma.value = chromaStrength
    },
    update(deltaSeconds) {
      if (chromaStrength > 0.0002) {
        chromaStrength = Math.max(0, chromaStrength - deltaSeconds * 0.055)
        pass.uniforms.uChroma.value = chromaStrength
      } else if (pass.uniforms.uChroma.value !== 0) {
        pass.uniforms.uChroma.value = 0
      }
    },
  }
}
