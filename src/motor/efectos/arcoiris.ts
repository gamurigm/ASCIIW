import type { Efecto } from './efecto';

/** Franjas de color que recorren las letras. Con una paleta, fluyen sus tonos. */
export const arcoiris: Efecto = {
  id: 14,
  nombre: 'Arcoíris',
  grupo: 'Ambiente',
  fase: 'tinta',
  glsl: `
float onda = fract(.75 * q.x + .55 * q.y + .06 * sin(6. * q.y + a) + .4 * luz - t);
vec3 franja = conPaleta || unColor ? tono(abs(2. * onda - 1.)) : .5 + .5 * cos(TAU * (onda + vec3(0., .67, .33)));
ink = mix(ink, franja * (piso < 1. ? .7 + .3 * luz : luz), min(1., 1.6 * intensidad));`,
};
