import type { Efecto } from './efecto';

// Tres rayos por vuelta. La luz se concentra en el canal y su ramificación.
export const tormenta: Efecto = {
  id: 7,
  nombre: 'Tormenta',
  grupo: 'Ambiente',
  fase: 'luz',
  glsl: `
float ciclo = t * 3.;
float semilla = floor(ciclo);
float y = pos.y;
float vida = fract(ciclo) - .27*y;
float energia = smoothstep(0.,.045,vida)*(1.-smoothstep(.22,.69,vida));
float eje = .5 + .29*sin(semilla*2.0944 + .4) + .14*(y-.5);
float d = pos.x - eje - .056*zigzag(2.7*y+semilla*.37)
          - .016*zigzag(8.3*y+semilla*.13) - .006*zigzag(21.*y);
float rama = y - .27 - .065*semilla;
float secundaria = d - rama*(semilla==1. ? -.52 : .52) - .018*sin(47.*rama);
float ancho = max(.011,1.7/rejilla.x);
float canal = banda(d,ancho) + .64*banda(secundaria,ancho)*step(0.,rama)*banda(rama,.36);
brilloLocal = energia * (.75*banda(d,.094) + canal);
destello = energia * canal * 1.25;
color = mix(vec3(.27,.31,1.),vec3(.08,.96,1.),banda(d,.036));`,
};
