import type { Efecto } from './efecto';

/** Una luz cruza el objetivo: raya azul horizontal, halo y fantasmas de lente. Las zonas claras también se estiran. */
export const anamorfico: Efecto = {
  id: 11,
  nombre: 'Destello anamórfico',
  grupo: 'Cine',
  fase: 'luz',
  glsl: `
// El diafragma se cierra: la escena baja y el destello manda.
ink *= 1. - .6 * intensidad;
float raya = 0.;
int salto = max(1, int(rejilla.x / 22.));
for (int k = -4; k <= 4; k++)
  raya += max(0., dot(muestra(c + ivec2(k * salto, 0)), vec3(.299, .587, .114)) - .78) * (1. - abs(float(k)) / 5.);
vec2 foco = vec2(.46 * aspecto.x * sin(a), (-.2 + .05 * cos(a)) * aspecto.y);
vec2 d = q - foco;
float fila = max(.012, 1.1 * aspecto.y / rejilla.y);
float barrido = exp(-abs(d.y) / fila) * exp(-abs(d.x) * 1.5);
float halo = pow(banda(length(d), .46), 2.);
float fantasma = 0.;
for (int k = 1; k <= 4; k++) {
  float radio = .035 + .03 * float(k);
  float lejos = length(q + foco * (.42 * float(k) - .2));
  fantasma += .5 * smoothstep(radio, .86 * radio, lejos) * (.4 + .6 * smoothstep(.5 * radio, radio, lejos));
}
color = mix(vec3(.1, .4, 1.), vec3(.62, .92, 1.), min(1., barrido + halo));
color = mix(color, mix(vec3(1., .5, .16), vec3(.2, 1., .7), pos.x), min(1., fantasma) * (1. - halo));
brilloLocal = barrido + .55 * halo + .32 * fantasma + min(.5, .29 * raya);
destello = barrido * exp(-abs(d.x) * 5.) + banda(length(d), .07);`,
};
