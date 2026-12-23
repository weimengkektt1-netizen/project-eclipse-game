import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'

export type AbyssBiomeMode = 'lava' | 'astral' | 'bamboo' | 'frost' | 'ancientGold'

// World coordinates keep rivers, clouds, auroras and stars anchored as the camera follows the hero.
export function createAbyss(mode: AbyssBiomeMode | boolean) {
  const resolved: AbyssBiomeMode = typeof mode === 'boolean' ? (mode ? 'lava' : 'astral') : mode
  const defines: Record<string, number> = {}
  if (resolved === 'lava') defines.LAVA = 1
  else if (resolved === 'bamboo') defines.BAMBOO = 1
  else if (resolved === 'frost') defines.FROST = 1
  else if (resolved === 'ancientGold') defines.ANCIENT = 1

  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    defines,
    vertexShader: `
      varying vec2 ground;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        ground = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec2 ground;
      uniform float time;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec3 lavaRiver(vec2 p) {
        p.y += time * .19;
        float detail = noise(4. * p - time * .04);
        float n = .63*noise(p + .27*detail) + .27*noise(2.4*p) + .1*detail;
        float crack = 1. - smoothstep(0., .086, abs(n-.51));
        float glow = 1. - smoothstep(0., .215, abs(n-.51));
        return vec3(.033,.005,.006) + vec3(.31,.018,.003)*glow
          + vec3(1.65,.185,.008) * crack*crack * (.52+.48*detail)
          + vec3(1.,.59,.08) * pow(crack,8.) * detail;
      }
      vec3 bambooMistValley(vec2 p) {
        vec2 q = p * .22;
        float drift1 = noise(q + vec2(time * .06, -time * .04));
        float drift2 = noise(q * 2.1 + vec2(-time * .05, time * .07) + drift1 * .6);
        float waterRipple = smoothstep(.56, .88, noise(p * .65 + vec2(0., time * .22)));
        vec3 valley = mix(vec3(.014, .048, .042), vec3(.055, .17, .145), drift2);
        vec3 mist = vec3(.14, .38, .31) * smoothstep(.42, .85, drift1 * drift2 * 1.45);
        vec3 jadeSheen = vec3(.22, .68, .54) * waterRipple * .24;
        return valley + mist + jadeSheen;
      }
      vec3 frostAuroraChasm(vec2 p) {
        vec2 q = p * .24;
        float crag = noise(q * 1.8) * .6 + noise(q * 4.2) * .4;
        float iceLine = 1. - smoothstep(0., .075, abs(crag - .52));
        float ribbon = sin(p.x * .14 + noise(p * .08 + time * .08) * 3.8 + time * .35);
        float aurora = smoothstep(.35, .98, ribbon * .5 + .5) * noise(p * .12 - time * .05);
        vec3 glacier = mix(vec3(.012, .028, .062), vec3(.05, .14, .26), crag);
        vec3 fissure = vec3(.38, .82, 1.15) * iceLine * .58;
        vec3 lights = mix(vec3(.12, .62, .82), vec3(.28, .88, .72), aurora) * aurora * .52;
        return glacier + fissure + lights;
      }
      vec3 ancientGoldCloudSea(vec2 p) {
        vec2 q = p * .16;
        float cloud1 = noise(q + vec2(time * .04, time * .025));
        float cloud2 = noise(q * 2.3 - vec2(time * .03, -time * .05) + cloud1 * .55);
        float billow = smoothstep(.32, .84, cloud1 * .55 + cloud2 * .55);
        float ember = smoothstep(.76, .95, noise(p * .85 + vec2(time * .12, -time * .18)));
        vec3 dusk = mix(vec3(.048, .022, .012), vec3(.26, .13, .042), billow);
        vec3 goldGlow = vec3(.86, .54, .16) * pow(billow, 2.2) * .56;
        vec3 motes = vec3(1.1, .78, .32) * ember * .35;
        return dusk + goldGlow + motes;
      }
      vec3 starField(vec2 p) {
        vec2 g = p*3.8;
        vec2 id = floor(g);
        float r = hash(id);
        vec2 c = vec2(hash(id+12.),hash(id+57.))*.74+.13;
        float star = 1.-smoothstep(.0, .045+.048*r, distance(fract(g),c));
        float fog = noise(p*.16 + .08*sin(time*.21))*.62 + .38*noise(p*.47);
        float mist = pow(fog, 3.);
        vec3 sky = mix(vec3(.006,.005,.032),vec3(.18,.034,.49),mist)
                 + vec3(.05,.13,.27)*smoothstep(.55,.9,noise(p*.11));
        return sky + step(.71,r)*star * vec3(.75,.91,1.45) * (.69+.31*sin(time*1.6+r*83.));
      }
      void main() {
        #ifdef LAVA
          vec3 col = lavaRiver(ground * .65);
        #elif defined(BAMBOO)
          vec3 col = bambooMistValley(ground);
        #elif defined(FROST)
          vec3 col = frostAuroraChasm(ground);
        #elif defined(ANCIENT)
          vec3 col = ancientGoldCloudSea(ground);
        #else
          vec3 col = starField(ground);
        #endif
        float fade = 1.-smoothstep(34., 68., length(ground));
        gl_FragColor = vec4(col * fade, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const surface = new Mesh(new PlaneGeometry(190, 190), material)
  surface.rotation.x = -Math.PI / 2
  surface.position.y = resolved === 'lava' ? -1.3 : resolved === 'bamboo' ? -1.8 : resolved === 'frost' ? -2.2 : resolved === 'ancientGold' ? -2.6 : -4.6
  surface.name = `abyss-${resolved}`
  return surface
}
