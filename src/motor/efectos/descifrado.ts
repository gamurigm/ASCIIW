import type { Efecto } from './efecto';

/** Secuencia de títulos: las letras buscan al azar hasta dar con la imagen. Sale más rápido de lo que entra. */
export const descifrado: Efecto = {
  id: 8,
  nombre: 'Descifrado',
  grupo: 'Cine',
  fase: 'tinta',
  glsl: `
// El bucle empieza con la imagen completa: así la miniatura del video y el PNG no salen negros.
float acto = fract(t + .5);
float turno = .55 * azar(i + 7) + .45 * min(1., length(q) / length(.5 * aspecto));
float entra = clamp((acto / .38 - turno * .72) / .28, 0., 1.);
float sale = clamp(((acto - .82) / .18 - (1. - turno) * .7) / .3, 0., 1.);
float fijo = min(entra, 1. - sale);
float busca = 1. - smoothstep(.6, .95, fijo);
int paso = int(acto * 75.);
if (busca > .5) s = luz > .03 || azar(i + 91) > .9 ? 1 + int(azar(i * 31 + paso * 977) * float(total - 1)) : 0;
vec3 senal = (unColor ? tinta : vec3(.16, 1., .66)) * (.25 + .75 * azar(i + paso * 53));
vec3 titulo = mix(ink, senal, busca) * smoothstep(0., .2, fijo);
titulo += (unColor ? tinta : vec3(.75, 1., .92)) * banda(fijo - .84, .14);
ink = mix(ink, titulo, min(1., 2. * intensidad));`,
};
