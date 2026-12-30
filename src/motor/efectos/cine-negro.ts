import type { Efecto } from './efecto';

/** Blanco y negro con luz de persiana y humo. Solo sobrevive el rojo, o la tinta elegida. Con una paleta, la plata toma sus tonos. */
export const cineNegro: Efecto = {
  id: 10,
  nombre: 'Cine negro',
  grupo: 'Cine',
  fase: 'tinta',
  glsl: `
float rojo = smoothstep(.28, .46, (rgb.r - max(rgb.g, rgb.b)) / max(rgb.r, .05)) * smoothstep(.12, .3, rgb.r);
float persiana = smoothstep(.1, .34, abs(fract(5. * (q.y + .3 * q.x)) - .5));
float foco = banda(q.x - .4 * aspecto.x * sin(a), .9);
vec2 aire = vec2(cos(a), sin(a));
float humo = bruma(q * 3.2 + .9 * aire) * bruma(q * 6.5 - 1.3 * aire.yx);
float sala = mix(1., .3 + foco * (.5 + .7 * persiana), min(1., 1.5 * intensidad));
float gris = clamp(smoothstep(.08, 1., luz) * sala + .45 * humo * foco * intensidad, 0., .9999);
// La letra y su brillo bajan juntos. Sin color, la densidad sola no alcanza para modelar una cara.
s = int(max(gris, .8 * rojo * luz) * float(total));
ink = mix((conPaleta ? tono(gris) : vec3(.93, .97, 1.)) * (.18 + .82 * gris), unColor ? tinta : vec3(1., .12, .14), rojo);`,
};
