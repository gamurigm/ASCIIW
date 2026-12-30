import type { Efecto } from './efecto';

export const lluvia: Efecto = {
  id: 1,
  nombre: 'Lluvia de letras',
  grupo: 'Ambiente',
  fase: 'tinta',
  glsl: `
float fase = fract(float(1 + int(2. * azar(c.x + 77))) * t + azar(c.x + 811) - float(c.y) / (rejilla.y * 1.22));
float cola = max(0., 1. - fase * 6.); cola *= cola * min(1., fase * 90.);
float punta = max(0., 1. - abs(fase * 70. - 1.));
float onda = fract(t - .32 * float(c.x) / rejilla.x - .62 * float(c.y) / rejilla.y);
float luzOnda = max(0., 1. - abs(onda * 9. - 4.5));
if (punta > .18) s = 1 + int(float(total - 1) * (.38 + .61 * azar(i + 19)));
vec3 gota = unColor ? tinta * .45 : vec3(8., 93., 115.) / 255.;
ink += intensidad * 2. * (ink * (-.08 + .23 * luzOnda) + gota * cola + .59 * punta);`,
};
