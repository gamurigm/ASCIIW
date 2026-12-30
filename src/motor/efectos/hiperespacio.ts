import type { Efecto } from './efecto';

/** Salto a la velocidad de la luz: la imagen se estira desde el centro entre estelas. */
export const hiperespacio: Efecto = {
  id: 12,
  nombre: 'Hiperespacio',
  grupo: 'Cine',
  fase: 'muestreo',
  glsl: `
float salto = pow(.5 - .5 * cos(a), 3.) * min(1., 1.6 * intensidad);
vec3 estirada = vec3(0.);
for (int k = 0; k < 10; k++) estirada += muestra(ivec2((.5 + (pos - .5) * (1. - .07 * salto * float(k))) * rejilla));
float radio = length(q);
float giro = (atan(q.y, q.x) / TAU + .5) * 96.;
int rayo = int(giro);
float cabeza = 1.1 * fract(azar(rayo + 9) + t * (2. + floor(3. * azar(rayo + 40))));
float estela = smoothstep(cabeza - .04 - .6 * salto, cabeza, radio) * step(radio, cabeza);
estela *= smoothstep(.03, .2, radio) * step(.45, azar(rayo + 70)) * banda(fract(giro) - .5, .5);
rgb = estirada * .1 * (1. - .6 * salto);
rgb += (unColor ? tinta : mix(vec3(.3, .5, 1.), vec3(1.), estela)) * estela * (.12 + 1.5 * salto) * min(1., 2. * intensidad);`,
};
