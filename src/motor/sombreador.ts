import type { Efecto } from './efectos/efecto';
import { EFECTOS } from './efectos';
import { TONOS } from './paletas';

const enFase = (fase: Efecto['fase']) => EFECTOS.filter((e) => e.fase === fase);
const casos = (fase: Efecto['fase']) =>
  enFase(fase)
    .map((e) => `if (efecto == ${e.id}) {${e.glsl}\n}`)
    .join(' else ');

export const VERTICES = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`;

// Los efectos se calculan por celda para conservar los trazos incluso al ampliar.
export const FRAGMENTOS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D fuente; uniform sampler2DArray letras;
uniform vec3 medida; uniform vec2 rejilla; uniform vec3 vista, tinta; // medida: ancho, alto y borde inferior de la franja.
uniform float t, lod, brillo, contraste, viveza, piso, intensidad;
uniform vec3 paleta[${TONOS}]; uniform int tonos; // De oscuro a claro. Se usan los primeros: tantos como diga tonos.
uniform int total, efecto;
uniform bool unColor, conPaleta;
out vec4 salida;
const float TAU = 6.28318530718, RESPLANDOR = .85;
float azar(int n){ uint x = uint(n) * 2654435769u; x ^= x >> 16; return float((x * 2246822519u) >> 8) / 16777216.; }
float banda(float d, float ancho){ return 1. - smoothstep(0., ancho, abs(d)); }
float zigzag(float x) { return abs(fract(x) - .5) * 4. - 1.; }
vec3 muestra(ivec2 c){
  vec3 color = texelFetch(fuente, clamp(c, ivec2(0), ivec2(rejilla)-1), 0).rgb;
  color = clamp(((color - .5) * contraste + .5) * brillo, 0., 1.);
  return viveza == 1. ? color : clamp(mix(vec3(dot(color, vec3(.299, .587, .114))), color, viveza), 0., 1.);
}
vec3 tono(float x){
  if (!conPaleta) return tinta * (.35 + .65 * x);
  x = clamp(x, 0., 1.) * float(tonos - 1); int k = min(int(x), tonos - 2);
  return mix(paleta[k], paleta[k + 1], x - float(k));
}
vec3 suave(vec2 u){
  vec2 x = u * rejilla - .5, f = fract(x); ivec2 b = ivec2(floor(x));
  return mix(mix(muestra(b), muestra(b + ivec2(1,0)), f.x), mix(muestra(b + ivec2(0,1)), muestra(b + 1), f.x), f.y);
}
float bruma(vec2 x){
  vec2 f = fract(x); int n = int(floor(x.x)) + 157 * int(floor(x.y)); f *= f * (3. - 2. * f);
  return mix(mix(azar(n), azar(n + 1), f.x), mix(azar(n + 157), azar(n + 158), f.x), f.y);
}
void main(){
  vec2 uv = vec2(gl_FragCoord.x, medida.z - gl_FragCoord.y) / medida.xy;
  vec2 p = min(((uv - vista.xy) / vista.z + vista.xy) * rejilla, rejilla - .001);
  ivec2 c = ivec2(p);
  int i = c.y * int(rejilla.x) + c.x;
  vec2 pos = (vec2(c) + .5) / rejilla;
  vec2 aspecto = medida.xy / min(medida.x, medida.y);
  vec2 q = (pos - .5) * aspecto;
  float a = TAU * t;
  vec3 rgb = muestra(c);
  ${casos('muestreo')}
  float luz = dot(rgb, vec3(.299, .587, .114));
  uint h = (uint(i) ^ (uint(i) >> 7)) * 2654435769u;
  // La variación evita bandas de una misma letra. Con pocos caracteres se notaría como ruido.
  float ruido = (float(h >> 28) - 8.) / 255. * min(1., float(total) / 20.);
  int s = min(int(clamp(luz + ruido, 0., .9999) * float(total)), total - 1);
  vec3 ink = unColor ? tinta * (piso < 1. ? .3 + .7 * luz : luz) : rgb / max(piso, max(rgb.r, max(rgb.g, rgb.b)));
  // La letra ya oscurece las sombras: si el tono también las apagara, los colores saldrían sucios.
  if (conPaleta) ink = tono(pow(luz, .7)) * (piso < 1. ? 1. : .15 + .85 * luz);
  ${casos('tinta')}
  if (${enFase('luz')
    .map((e) => `efecto == ${e.id}`)
    .join(' || ')}) {
    vec3 color = vec3(0.);
    float brilloLocal = 0.;
    float destello = 0.;
    ${casos('luz')}
    if (s == 0 && brilloLocal + destello > .001) {
      s = 1 + int(azar(i+51) * float(total-1));
      ink = vec3(0.);
    }
    float fuerza = intensidad * 1.84;
    if (destello*fuerza > .23) s = max(s, int((.65+.34*azar(i+316))*float(total)));
    ink = mix(ink, unColor ? tinta : color, min(1., fuerza * brilloLocal));
    ink += fuerza * destello * (unColor ? tinta : vec3(1.,.91,.78));
  }
  // Cada letra ilumina su celda con una copia borrosa de sí misma. Sin eso, el hueco negro se come media imagen.
  vec3 letra = vec3(fract(p), float(s));
  float trazo = textureLod(letras, letra, lod).r;
  float halo = RESPLANDOR * textureLod(letras, letra, max(lod + 1., 3.5)).r;
  salida = vec4(clamp(ink, 0., 1.) * (trazo + halo * (1. - trazo)), 1);
}`;
