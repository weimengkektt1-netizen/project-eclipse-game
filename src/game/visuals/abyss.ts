import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'

// World coordinates keep the river and stars anchored as the camera follows the hero.
export function createAbyss(lava: boolean) {
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    defines: lava ? { LAVA: 1 } : {},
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
          vec3 col = lavaRiver(ground * .89);
        #else
          vec3 col = starField(ground);
        #endif
        float fade = 1.-smoothstep(13.,27.,length(ground));
        gl_FragColor = vec4(col * fade, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const surface = new Mesh(new PlaneGeometry(110, 110), material)
  surface.rotation.x = -Math.PI / 2
  surface.position.y = lava ? -1.18 : -4.6
  surface.name = lava ? 'molten-river' : 'celestial-abyss'
  return surface
}
