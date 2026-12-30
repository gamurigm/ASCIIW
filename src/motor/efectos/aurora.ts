import type { Efecto } from './efecto';

// Aurora: pliegues de luz y filamentos verticales.
export const aurora: Efecto = {
  id: 2,
  nombre: 'Aurora',
  grupo: 'Ambiente',
  fase: 'luz',
  glsl: `
float u = pos.x * 6. + a;
float d = pos.y - .5 - .17*sin(u) - .09*sin(11.*pos.x - 2.*a);
float rayo = .74 + .26*sin(122.*pos.x + 3.*a + 4.*sin(u));
brilloLocal = (.54*banda(d, .25) + .55*banda(d, .043) + .34*banda(d+.115,.048)) * rayo;
color = mix(vec3(.49,.19,1.),vec3(.04,1.,.72),.5+.5*sin(4.*pos.x-a+9.*d));
destello = .35*banda(d,.024);`,
};
