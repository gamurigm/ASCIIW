import { ALTO_LETRA, ANCHO_LETRA, rasterizar } from './letras';
import { FRAGMENTOS, VERTICES } from './sombreador';

/** Centro (de 0 a 1) y aumento de la parte que se ve. */
export type Zona = readonly [x: number, y: number, aumento: number];
export const COMPLETA: Zona = [0.5, 0.5, 1];

/** Los porcentajes van de 0 a 1 o más. */
export interface Estilo {
  efecto: number;
  intensidad: number;
  brillo: number;
  contraste: number;
  /** 0 deja la foto en gris y 1 respeta sus colores. */
  viveza: number;
  tinta: string;
  /** La escena y las luces de los efectos usan solo `tinta`. */
  unColor: boolean;
  /** Colores de la escena, de oscuro a claro. Tiene prioridad sobre `unColor`, que sigue mandando en las luces. */
  paleta?: readonly string[];
}
export interface Toma {
  w: number;
  h: number;
  /** Momento del bucle, de 0 a 1. */
  t: number;
  zona?: Zona;
  /** Franja de píxeles que se dibuja. Sin indicarla, la imagen entera. */
  desde?: number;
  filas?: number;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

/** Dibuja con WebGL una cuadrícula de colores como letras. */
export function crearMotor(gl: WebGL2RenderingContext) {
  const p = gl.createProgram()!;
  for (const [tipo, codigo] of [
    [gl.VERTEX_SHADER, VERTICES],
    [gl.FRAGMENT_SHADER, FRAGMENTOS],
  ] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error('Sombreador: ' + gl.getProgramInfoLog(p));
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

  let nx = 1,
    ny = 1,
    total = 1;
  return {
    /** Devuelve los caracteres distintos, de oscuro a claro. */
    cargarLetras(alfabeto: string) {
      const { letras, datos } = rasterizar(alfabeto);
      total = letras.length;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        gl.R8,
        ANCHO_LETRA,
        ALTO_LETRA,
        total,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        datos,
      );
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.activeTexture(gl.TEXTURE0);
      return letras;
    },

    /** Recibe un píxel por letra. */
    cargarCeldas(celdas: HTMLCanvasElement) {
      nx = celdas.width;
      ny = celdas.height;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, celdas);
    },

    pintar({ w, h, t, zona = COMPLETA, desde = 0, filas = h }: Toma, estilo: Estilo) {
      gl.viewport(0, 0, w, filas);
      gl.uniform3f(U.medida, w, h, desde + filas);
      gl.uniform2f(U.rejilla, nx, ny);
      gl.uniform3f(U.vista, ...zona);
      gl.uniform3fv(U.tinta, rgb(estilo.tinta));
      gl.uniform1i(U.conPaleta, Number(!!estilo.paleta));
      if (estilo.paleta) {
        gl.uniform3fv(U.paleta, estilo.paleta.flatMap(rgb));
        gl.uniform1i(U.tonos, estilo.paleta.length);
      }
      gl.uniform1f(U.t, t);
      gl.uniform1f(U.lod, Math.max(0, Math.log2(ANCHO_LETRA / ((w / nx) * zona[2]))));
      gl.uniform1f(U.brillo, estilo.brillo);
      gl.uniform1f(U.contraste, estilo.contraste);
      gl.uniform1f(U.viveza, estilo.viveza);
      gl.uniform1f(U.piso, total < 10 ? 1 : 0.49);
      gl.uniform1i(U.total, total);
      gl.uniform1i(U.efecto, estilo.efecto);
      gl.uniform1f(U.intensidad, estilo.intensidad);
      gl.uniform1i(U.unColor, Number(estilo.unColor));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
