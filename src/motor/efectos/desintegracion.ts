import type { Efecto } from './efecto';

/** La imagen se vuelve ceniza, el viento se la lleva y se recompone. */
export const desintegracion: Efecto = {
  id: 9,
  nombre: 'Desintegración',
  grupo: 'Cine',
  fase: 'muestreo',
  glsl: `
float ida = smoothstep(.08, .66, t);
float vuelta = 1. - pow(1. - clamp((t - .68) / .28, 0., 1.), 3.);
float avance = ida * (1. - vuelta);
float orden = .62 * (1. - pos.x) + .38 * bruma(q * 7. + 3.);
float k = clamp((avance * 1.8 - orden) / .8, 0., 1.);
vec2 viento = vec2(.3, -.2) * k * k * (.3 + 1.4 * azar(i + 5));
viento += .05 * k * vec2(sin(9. * pos.y + a), cos(11. * pos.x - a));
// Se busca de dónde vino cada grano. Cuanto más avanza, menos quedan; siempre flota algo de ceniza.
ivec2 grano = ivec2(floor((pos - viento * 2. * intensidad / aspecto) * rejilla));
bool fuera = any(lessThan(grano, ivec2(0))) || any(greaterThanEqual(grano, ivec2(rejilla)));
float queda = !fuera && azar(grano.y * 4099 + grano.x) >= .86 * k ? 1. : 0.;
rgb = muestra(grano) * queda;
rgb += (unColor ? tinta : vec3(1., .4, .1)) * queda * (.75 * banda(k - .24, .22) + .3 * k * azar(i + int(t * 60.)));`,
};
