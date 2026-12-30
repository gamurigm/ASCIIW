import type { Efecto } from './efecto';

// Dos pulsos concéntricos encienden primero los contornos.
export const pulso: Efecto = {
  id: 3,
  nombre: 'Pulso carmesí',
  grupo: 'Ambiente',
  fase: 'luz',
  glsl: `
float frente = fract(2.*t - .78 * length(q) / length(.5*aspecto) + .18);
float borde = length(rgb - muestra(c + ivec2(1,0))) + length(rgb - muestra(c + ivec2(0,1)));
float latido = banda(frente-.32,.12) + .52*banda(frente-.51,.067);
brilloLocal = latido * (.53 + .75*min(1.,borde*2.));
destello = banda(frente-.32,.024) * (.38 + .62*min(1.,borde*3.));
color = vec3(1.,.025,.14);`,
};
