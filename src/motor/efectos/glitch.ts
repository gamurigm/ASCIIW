import type { Efecto } from './efecto';

// Solo unas pocas líneas pierden la sincronía al pasar la banda.
export const glitch: Efecto = {
  id: 4,
  nombre: 'Glitch prisma',
  grupo: 'Ambiente',
  fase: 'muestreo',
  glsl: `
float fila = azar(c.y / 2 + 61);
float barrido = banda(fract(pos.y - t + .035 * fila) - .5, .17);
float salto = barrido * smoothstep(.32, .92, fila) * intensidad;
int dx = int(round(salto * (.029 * rejilla.x + 1.) * sign(azar(c.y / 3) - .5)));
ivec2 eco = ivec2(max(1, int(.025 * rejilla.x)), 0);
vec3 desplazado = muestra(c + ivec2(dx, 0));
vec3 prisma = vec3(muestra(c-eco).r, desplazado.g, muestra(c+eco).b);
rgb = mix(rgb, mix(desplazado, prisma, unColor ? .25 : .85), min(1., 2.*salto));
rgb += (unColor ? tinta : vec3(.12,.82,.91)) * .46 * barrido * intensidad * fila;`,
};
