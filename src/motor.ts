export type Vista = [number, number, number];
const TW = 40,
  TH = 60;
export const ASPECTO_LETRA = TW / TH;
const VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`;

// Los efectos se calculan por celda para conservar los trazos incluso al ampliar.
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D fuente; uniform sampler2DArray letras;
uniform vec3 medida; uniform vec2 rejilla; uniform vec3 vista, tinta; // medida: ancho, alto y borde inferior de la franja.
uniform float t, lod, brillo, contraste, piso, intensidad;
uniform int total, efecto;
uniform bool unColor;
out vec4 salida;
const float TAU = 6.28318530718;
float azar(int n){ uint x = uint(n) * 2654435769u; x ^= x >> 16; return float((x * 2246822519u) >> 8) / 16777216.; }
float banda(float d, float ancho){ return 1. - smoothstep(0., ancho, abs(d)); }
float zigzag(float x) { return abs(fract(x) - .5) * 4. - 1.; }
vec3 muestra(ivec2 c){
  vec3 color = texelFetch(fuente, clamp(c, ivec2(0), ivec2(rejilla)-1), 0).rgb;
  return clamp(((color - .5) * contraste + .5) * brillo, 0., 1.);
}
void main(){
  vec2 uv = vec2(gl_FragCoord.x, medida.z - gl_FragCoord.y) / medida.xy;
  vec2 p = min(((uv - vista.xy) / vista.z + vista.xy) * rejilla, rejilla - .001);
  ivec2 c = ivec2(p);
  vec2 pos = (vec2(c) + .5) / rejilla;
  vec2 aspecto = medida.xy / min(medida.x, medida.y);
  vec2 q = (pos - .5) * aspecto;
  float a = TAU * t;
  vec3 rgb = muestra(c);
  if (efecto == 4) {
    // Solo unas pocas líneas pierden la sincronía al pasar la banda.
    float fila = azar(c.y / 2 + 61);
    float barrido = banda(fract(pos.y - t + .035 * fila) - .5, .17);
    float salto = barrido * smoothstep(.32, .92, fila) * intensidad;
    int dx = int(round(salto * (.029 * rejilla.x + 1.) * sign(azar(c.y / 3) - .5)));
    ivec2 eco = ivec2(max(1, int(.025 * rejilla.x)), 0);
    vec3 desplazado = muestra(c + ivec2(dx, 0));
    vec3 prisma = vec3(muestra(c-eco).r, desplazado.g, muestra(c+eco).b);
    rgb = mix(rgb, mix(desplazado, prisma, unColor ? .25 : .85), min(1., 2.*salto));
    rgb += (unColor ? tinta : vec3(.12,.82,.91)) * .46 * barrido * intensidad * fila;
  }
  float luz = dot(rgb, vec3(.299, .587, .114));
  int i = c.y * int(rejilla.x) + c.x;
  uint h = (uint(i) ^ (uint(i) >> 7)) * 2654435769u;
  // La variación evita bandas de una misma letra. Con pocos caracteres se notaría como ruido.
  float ruido = (float(h >> 28) - 8.) / 255. * min(1., float(total) / 20.);
  int s = min(int(clamp(luz + ruido, 0., .9999) * float(total)), total - 1);
  vec3 ink = unColor ? tinta * (piso < 1. ? .3 + .7 * luz : luz) : rgb / max(piso, max(rgb.r, max(rgb.g, rgb.b)));
  if (efecto == 1) {
    float fase = fract(float(1 + int(2. * azar(c.x + 77))) * t + azar(c.x + 811) - float(c.y) / (rejilla.y * 1.22));
    float cola = max(0., 1. - fase * 6.); cola *= cola * min(1., fase * 90.);
    float punta = max(0., 1. - abs(fase * 70. - 1.));
    float onda = fract(t - .32 * float(c.x) / rejilla.x - .62 * float(c.y) / rejilla.y);
    float luzOnda = max(0., 1. - abs(onda * 9. - 4.5));
    if (punta > .18) s = 1 + int(float(total - 1) * (.38 + .61 * azar(i + 19)));
    vec3 gota = unColor ? tinta * .45 : vec3(8., 93., 115.) / 255.;
    ink += intensidad * 2. * (ink * (-.08 + .23 * luzOnda) + gota * cola + .59 * punta);
  } else if (efecto != 0 && efecto != 4) {
    vec3 color = vec3(0.);
    float brilloLocal = 0.;
    float destello = 0.;
    if (efecto == 2) {
      // Aurora: pliegues de luz y filamentos verticales.
      float u = pos.x * 6. + a;
      float d = pos.y - .5 - .17*sin(u) - .09*sin(11.*pos.x - 2.*a);
      float rayo = .74 + .26*sin(122.*pos.x + 3.*a + 4.*sin(u));
      brilloLocal = (.54*banda(d, .25) + .55*banda(d, .043) + .34*banda(d+.115,.048)) * rayo;
      color = mix(vec3(.49,.19,1.),vec3(.04,1.,.72),.5+.5*sin(4.*pos.x-a+9.*d));
      destello = .35*banda(d,.024);
    } else if (efecto == 3) {
      // Dos pulsos concéntricos encienden primero los contornos.
      float frente = fract(2.*t - .78 * length(q) / length(.5*aspecto) + .18);
      float borde = length(rgb - muestra(c + ivec2(1,0))) + length(rgb - muestra(c + ivec2(0,1)));
      float latido = banda(frente-.32,.12) + .52*banda(frente-.51,.067);
      brilloLocal = latido * (.53 + .75*min(1.,borde*2.));
      destello = banda(frente-.32,.024) * (.38 + .62*min(1.,borde*3.));
      color = vec3(1.,.025,.14);
    } else if (efecto == 5) {
      // Cada luciérnaga deriva dentro de su zona y respira a su propio ritmo.
      vec2 zona = q * 6. + .5;
      ivec2 id = ivec2(floor(zona));
      int semilla = id.x * 397 + id.y * 941 + 415;
      float fase = TAU * azar(semilla);
      vec2 delta = fract(zona) - .5 - .29 * vec2(sin(a+fase),cos(2.*a+fase));
      float radio = clamp(6.8*aspecto.x/rejilla.x,.084,.21);
      float chispa = smoothstep(-.6,1.,sin(a*(1.+floor(3.*azar(semilla+3)))+fase));
      float d = length(delta);
      destello = banda(d,radio) * chispa;
      brilloLocal = .72*banda(d,.21)*chispa + destello;
      color = mix(vec3(1.,.45,.06),vec3(1.,.93,.42),azar(semilla+6));
    } else if (efecto == 6) {
      // La corona pasa por detrás de las luces de la imagen.
      vec2 luna = q - vec2(.29*cos(a),.19*sin(a));
      float borde = length(luna) - .265;
      float reflejo = banda(length(luna-.265*vec2(cos(3.*a),sin(3.*a))),.12);
      ink *= 1. - .72*intensidad*(1.-smoothstep(-.12,.0,borde));
      brilloLocal = (.69*banda(borde,.10) + .91*banda(borde,.024))*(1.-.77*luz);
      destello = reflejo + .54*banda(borde,.017);
      color = mix(vec3(.92,.13,.53),vec3(1.,.64,.16),clamp(.5+1.4*luna.y,0.,1.));
    } else if (efecto == 7) {
      // Tres rayos por vuelta. La luz se concentra en el canal y su ramificación.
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
      color = mix(vec3(.27,.31,1.),vec3(.08,.96,1.),banda(d,.036));
    }
    if (s == 0 && brilloLocal + destello > .001) {
      s = 1 + int(azar(i+51) * float(total-1));
      ink = vec3(0.);
    }
    float fuerza = intensidad * 1.84;
    if (destello*fuerza > .23) s = max(s, int((.65+.34*azar(i+316))*float(total)));
    ink = mix(ink, unColor ? tinta : color, min(1., fuerza * brilloLocal));
    ink += fuerza * destello * (unColor ? tinta : vec3(1.,.91,.78));
  }
  salida = vec4(clamp(ink, 0., 1.) * textureLod(letras, vec3(fract(p), float(s)), lod).r, 1);
}`;

export function crearMotor(gl: WebGL2RenderingContext) {
  const p = gl.createProgram()!;
  for (const [tipo, codigo] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('Sombreador: ' + gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const U = new Proxy<Record<string, WebGLUniformLocation | null>>(
    {},
    { get: (memo, n: string) => (memo[n] ??= gl.getUniformLocation(p, n)) },
  );
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const eje of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, eje, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
  gl.uniform1i(U.letras, 1);
  // Dibuja cada carácter una vez y los ordena por la tinta que ocupan, de oscuro a claro.
  function cargarLetras(alfabeto: string) {
    const texto = alfabeto.normalize('NFC');
    // Una celda por carácter visible, incluso si combina varios puntos de código.
    const caracteres = Intl.Segmenter
      ? Array.from(new Intl.Segmenter().segment(texto), (parte) => parte.segment)
      : Array.from(texto);
    const lista = [' ', ...new Set(caracteres.filter((c) => c.trim()))];
    if (lista.length === 1) lista.push('#');
    const c = document.createElement('canvas');
    c.width = TW;
    c.height = TH;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    const fuente = (n: number) =>
      `700 ${n}px "Cascadia Mono","Lucida Console",Menlo,"Roboto Mono",ui-monospace,monospace`;
    g.font = fuente(100);
    const tam = Math.min(TH * 1.04, (TW * 100) / Math.max(...lista.map((l) => g.measureText(l).width)));
    g.font = fuente(tam);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    const hechas = lista
      .map((letra) => {
        g.clearRect(0, 0, TW, TH);
        if ('░▒▓█'.includes(letra)) {
          g.globalAlpha = ('░▒▓█'.indexOf(letra) + 1) / 4;
          g.fillRect(1, 1, TW - 2, TH - 2);
          g.globalAlpha = 1;
        } else g.fillText(letra, TW / 2, TH * 0.5 + tam * 0.35);
        const px = g.getImageData(0, 0, TW, TH).data,
          gris = new Uint8Array(TW * TH);
        let peso = 0;
        for (let i = 0; i < gris.length; i++) peso += gris[i] = px[i * 4 + 3];
        return { letra, gris, peso };
      })
      .sort((a, b) => a.peso - b.peso);

    const datos = new Uint8Array(TW * TH * hechas.length);
    hechas.forEach((h, i) => datos.set(h.gris, i * TW * TH));
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      gl.R8,
      TW,
      TH,
      hechas.length,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      datos,
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.activeTexture(gl.TEXTURE0);
    return hechas.map((h) => h.letra);
  }
  // Dibuja solo la franja de n filas de píxeles que empieza en desde.
  function pintar({
    w,
    h,
    t,
    v,
    nx,
    ny,
    tinte,
    brillo,
    contraste,
    total,
    efecto,
    intensidad,
    color,
    desde,
    n,
  }: {
    w: number;
    h: number;
    t: number;
    v: Vista;
    nx: number;
    ny: number;
    tinte: string;
    brillo: number;
    contraste: number;
    total: number;
    efecto: number;
    intensidad: number;
    color: number;
    desde: number;
    n: number;
  }) {
    gl.viewport(0, 0, w, n);
    gl.uniform3f(U.medida, w, h, desde + n);
    gl.uniform2f(U.rejilla, nx, ny);
    gl.uniform3f(U.vista, ...v);
    gl.uniform3fv(
      U.tinta,
      [1, 3, 5].map((i) => parseInt(tinte.slice(i, i + 2), 16) / 255),
    );
    gl.uniform1f(U.t, t);
    gl.uniform1f(U.lod, Math.max(0, Math.log2(TW / ((w / nx) * v[2]))));
    gl.uniform1f(U.brillo, brillo / 100);
    gl.uniform1f(U.contraste, contraste / 100);
    gl.uniform1f(U.piso, total < 10 ? 1 : 0.49);
    gl.uniform1i(U.total, total);
    gl.uniform1i(U.efecto, efecto);
    gl.uniform1f(U.intensidad, intensidad);
    gl.uniform1i(U.unColor, color);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { cargarLetras, pintar };
}
