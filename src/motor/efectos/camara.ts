import type { Efecto } from './efecto';

/** Travelling alrededor de la imagen. Lo claro y lo bajo se toma como cercano, y por eso se mueve más. */
export const camara: Efecto = {
  id: 13,
  nombre: 'Cámara 3D',
  grupo: 'Cine',
  fase: 'muestreo',
  glsl: `
vec2 paso = vec2(cos(a), .55 * sin(a)) * .16 * intensidad / aspecto;
vec2 base = .5 + (pos - .5) * (.92 - .09 * intensidad * (1. - cos(a)));
vec2 u = base;
float cerca = 0.;
for (int k = 0; k < 3; k++) {
  vec3 zona = muestra(ivec2((u + vec2(.02, 0.)) * rejilla)) + muestra(ivec2((u - vec2(.02, 0.)) * rejilla))
            + muestra(ivec2((u + vec2(0., .02)) * rejilla)) + muestra(ivec2((u - vec2(0., .02)) * rejilla));
  cerca = .6 * dot(zona * .25, vec3(.299, .587, .114)) + .4 * u.y;
  u = base + paso * (cerca - .45);
}
rgb = suave(u) * (.8 + .45 * cerca);`,
};
