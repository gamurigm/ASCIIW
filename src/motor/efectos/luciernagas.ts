import type { Efecto } from './efecto';

// Cada luciérnaga deriva dentro de su zona y respira a su propio ritmo.
export const luciernagas: Efecto = {
  id: 5,
  nombre: 'Luciérnagas',
  grupo: 'Ambiente',
  fase: 'luz',
  glsl: `
vec2 zona = q * 6. + .5;
ivec2 id = ivec2(floor(zona));
int semilla = id.x * 397 + id.y * 941 + 415;
float fase = TAU * azar(semilla);
vec2 delta = fract(zona) - .5 - .29 * vec2(sin(a+fase),cos(2.*a+fase));
float radio = clamp(6.8*aspecto.x/rejilla.x,.084,.21);
float chispa = smoothstep(-.6,1.,sin(a*(1.+floor(3.*azar(semilla+3)))+fase));
float d = length(delta);
destello = banda(d,radio) * chispa;
brilloLocal = .72*banda(d,.21)*chispa + destello;
color = mix(vec3(1.,.45,.06),vec3(1.,.93,.42),azar(semilla+6));`,
};
