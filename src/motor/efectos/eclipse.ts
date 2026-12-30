import type { Efecto } from './efecto';

// La corona pasa por detrás de las luces de la imagen.
export const eclipse: Efecto = {
  id: 6,
  nombre: 'Eclipse',
  grupo: 'Ambiente',
  fase: 'luz',
  glsl: `
vec2 luna = q - vec2(.29*cos(a),.19*sin(a));
float borde = length(luna) - .265;
float reflejo = banda(length(luna-.265*vec2(cos(3.*a),sin(3.*a))),.12);
ink *= 1. - .72*intensidad*(1.-smoothstep(-.12,.0,borde));
brilloLocal = (.69*banda(borde,.10) + .91*banda(borde,.024))*(1.-.77*luz);
destello = reflejo + .54*banda(borde,.017);
color = mix(vec3(.92,.13,.53),vec3(1.,.64,.16),clamp(.5+1.4*luna.y,0.,1.));`,
};
