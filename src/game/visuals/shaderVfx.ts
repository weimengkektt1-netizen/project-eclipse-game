import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three'

const GLSL_NOISE_LIB = /* glsl */ `
  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.05 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`

/**
 * Swirling painterly ink/nebula portal core shader (inspired by Gate of Mists dual-portal gateways).
 * Renders animated polar spiral mist clouds, bright energy rim fresnel, and floating inner motes.
 */
export function createPortalVortexMaterial(primaryHex: number, secondaryHex: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new Color(primaryHex) },
      uSecondary: { value: new Color(secondaryHex) },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uOpacity;
      ${GLSL_NOISE_LIB}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float swirl = angle + (1.0 - r) * 3.8 - uTime * 1.15;
        vec2 warped = vec2(cos(swirl), sin(swirl)) * (r * 2.35);

        float cloudA = fbm(warped + vec2(uTime * 0.24, -uTime * 0.18));
        float cloudB = fbm(warped * 1.85 - vec2(uTime * 0.35, uTime * 0.22) + cloudA * 1.15);

        // Rich dark moody swirling clouds with crisp luminous rim (no milky white blowout!)
        float coreGlow = smoothstep(0.62, 0.0, r) * (0.28 + 0.52 * cloudB);
        float outerRim = smoothstep(0.74, 0.96, r) * (1.0 - smoothstep(0.95, 1.0, r));
        float mistPattern = smoothstep(0.2, 0.85, cloudA * 0.55 + cloudB * 0.55);

        vec3 deepBg = mix(vec3(0.025, 0.04, 0.07), uSecondary * 0.52, mistPattern);
        vec3 col = mix(deepBg, uPrimary * 0.88, mistPattern * 0.72);
        col += mix(uPrimary, vec3(0.96, 0.98, 1.0), 0.42) * coreGlow * 0.48;
        col += mix(uPrimary, vec3(1.0), 0.35) * outerRim * 1.18;

        float alpha = (0.86 + 0.14 * mistPattern) * (1.0 - smoothstep(0.94, 1.0, r)) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}

/**
 * Animated glowing floor energy trail shader curving from a central floor dial into a 3D portal.
 */
export function createLeadingTrailMaterial(colorHex: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(colorHex) },
      uOpacity: { value: 0.88 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      ${GLSL_NOISE_LIB}
      void main() {
        // vUv.x = length along trail (0=dial -> 1=portal), vUv.y = width (0..1)
        float across = abs(vUv.y - 0.5) * 2.0;
        float edgeMask = (1.0 - smoothstep(0.38, 1.0, across));
        float borderLine = smoothstep(0.58, 0.78, across) * (1.0 - smoothstep(0.84, 1.0, across));
        float flow = vnoise(vec2(vUv.x * 7.5 - uTime * 2.4, vUv.y * 3.5));
        float pulse = 0.55 + 0.45 * sin(vUv.x * 16.0 - uTime * 5.2);
        float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));

        vec3 col = uColor * (0.65 + flow * 0.85) + vec3(1.0, 0.96, 0.88) * borderLine * 1.1;
        float alpha = (edgeMask * (0.34 + 0.42 * flow * pulse) + borderLine * 0.78) * ends * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}

/**
 * Custom GLSL painterly noise-dissolved crescent slash shader for melee swordplay & skills.
 * Produces a white-hot leading edge with ink-fire torn trailing flames as uProgress sweeps 0 -> 1.
 */
export function createPainterlySlashMaterial(colorHex: number, coreHex = 0xfff6dc): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new Color(colorHex) },
      uCore: { value: new Color(coreHex) },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uProgress;
      uniform vec3 uColor;
      uniform vec3 uCore;
      uniform float uOpacity;
      ${GLSL_NOISE_LIB}
      void main() {
        // vUv.x sweeps along arc angle (0 -> 1), vUv.y goes inner (0) -> outer blade edge (1)
        float n = fbm(vec2(vUv.x * 6.5 - uProgress * 2.2, vUv.y * 5.0));
        float tailFade = smoothstep(0.0, 0.34 + uProgress * 0.35, vUv.x);
        float headCut = 1.0 - smoothstep(0.86, 1.0, vUv.x);
        float bladeProfile = smoothstep(0.08, 0.72, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float dissolve = smoothstep(uProgress * 0.92 - 0.14, uProgress * 0.92 + 0.28, n * 0.68 + vUv.y * 0.46);
        float hotEdge = smoothstep(0.68, 0.94, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));

        float mask = tailFade * headCut * bladeProfile * dissolve;
        if (mask < 0.01) discard;

        vec3 col = mix(uColor * 1.45, uCore * 1.85, clamp(hotEdge * 1.35 + n * 0.25, 0.0, 1.0));
        float alpha = mask * (1.0 - uProgress * 0.78) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}

/**
 * Custom GLSL expanding plasma/rune shockwave shader with electric jagged ring energy.
 */
export function createShockwaveShaderMaterial(colorHex: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new Color(colorHex) },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uProgress;
      uniform vec3 uColor;
      uniform float uOpacity;
      ${GLSL_NOISE_LIB}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float n = vnoise(vec2(ang * 4.5, r * 6.0 - uProgress * 5.0));
        float ringCenter = 0.78;
        float ringDist = abs(r - (ringCenter + (n - 0.5) * 0.08));
        float mainRing = smoothstep(0.16, 0.0, ringDist);
        float innerEcho = smoothstep(0.12, 0.0, abs(r - 0.52)) * 0.45;
        float coreWash = smoothstep(0.82, 0.1, r) * (1.0 - uProgress) * 0.24;

        float intensity = mainRing + innerEcho + coreWash;
        vec3 col = mix(uColor * 1.4, vec3(1.0, 0.97, 0.9), mainRing * 0.58);
        float alpha = intensity * (1.0 - uProgress) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  })
}

/**
 * Soft Fresnel-faded Volumetric God-Ray shader: eliminates hard geometric cylinder edges
 * by smoothly fading opacity at grazing side angles and top/bottom caps.
 */
export function createGodRayShaderMaterial(colorHex: number, baseOpacity = 0.075): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(colorHex) },
      uOpacity: { value: baseOpacity },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 2.2);
        float verticalFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.52, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 18.0 + uTime * 0.9);
        float alpha = fresnel * verticalFade * shimmer * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  })
}

/**
 * Animated GLSL licking flame shader for cathedral braziers & torches:
 * white-hot incandescent core rising into swirling orange/crimson fire tongues.
 */
export function createFireFlameShaderMaterial(
  coreHex = 0xfff2b8,
  midHex = 0xff7b24,
  tipHex = 0xb81e12,
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new Color(coreHex) },
      uMid: { value: new Color(midHex) },
      uTip: { value: new Color(tipHex) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uMid;
      uniform vec3 uTip;
      ${GLSL_NOISE_LIB}
      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float sway = sin(uv.y * 5.0 - uTime * 7.5) * 0.16 * uv.y;
        float n = fbm(vec2((x + sway) * 2.6, uv.y * 3.4 - uTime * 3.6));

        // Teardrop flame silhouette eroded by upward-flowing noise
        float width = mix(0.86, 0.08, pow(uv.y, 0.78));
        float shape = 1.0 - smoothstep(width * 0.25, width, abs(x + sway) + (n - 0.45) * 0.48);
        float baseMask = smoothstep(0.0, 0.14, uv.y) * (1.0 - smoothstep(0.76, 1.0, uv.y));
        float fire = shape * baseMask;
        if (fire < 0.03) discard;

        vec3 col = mix(uTip, uMid, smoothstep(0.15, 0.62, fire));
        col = mix(col, uCore * 1.35, smoothstep(0.58, 0.92, fire) * (1.0 - uv.y * 0.55));
        gl_FragColor = vec4(col, clamp(fire * 1.25, 0.0, 0.96));
      }
    `,
  })
}
