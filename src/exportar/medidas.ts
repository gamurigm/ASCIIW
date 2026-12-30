import { ALTO_LETRA, ANCHO_LETRA } from '../motor/letras';

type Medida = [w: number, h: number];
export interface Pedido {
  ancho: number;
  alto: number;
  columnas: number;
  /** Lado corto en píxeles. 0 es automática. */
  resolucion: number;
  /** Mayor resolución que el dispositivo reproduce fluida. 0 si no se sabe. */
  limiteVideo: number;
  /** Lado máximo que admite la GPU. */
  maximo: number;
}

/** Letras por fila y por columna para que el dibujo conserve su proporción. */
export function cuadricula(ancho: number, alto: number, columnas: number): Medida {
  return [columnas, Math.max(1, Math.round(((columnas * alto) / ancho) * (ANCHO_LETRA / ALTO_LETRA)))];
}

const escala = (ancho: number, alto: number, r: number) =>
  Math.min((r * 16) / 9 / Math.max(ancho, alto), r / Math.min(ancho, alto));

// Con otros tamaños el codificador estira la imagen un par de píxeles y desenfoca las letras.
function multiploDe4({ ancho, alto }: Pedido, r: number): Medida {
  const e = escala(ancho, alto, r);
  return [Math.max(4, 4 * Math.round((ancho * e) / 4)), Math.max(4, 4 * Math.round((alto * e) / 4))];
}

function imagenFina({ ancho, alto, columnas, maximo }: Pedido): Medida {
  // Letras de 10 x 15 px, justo la cuarta parte de su textura, o mayores si así la imagen llega a 4K.
  const [x, y] = cuadricula(ancho, alto, columnas),
    ideal = Math.max(10, 2 * Math.ceil((ancho * escala(ancho, alto, 2160)) / x / 2));
  // Desde 4320 px de ancho, Android la reduce a 1/4 saltando píxeles y se ve con grano en una pantalla de 1080.
  // 50 megapíxeles es lo que hace la cámara de un celular.
  const tope = Math.min(maximo / x, 4319 / x, Math.sqrt(5e7 / (x * y * 1.5)));
  const letra = Math.max(2, 2 * Math.floor(Math.min(ideal, tope) / 2));
  return [x * letra, y * letra * 1.5];
}

/** En automático el video usa la mayor resolución fluida, y la imagen la que piden sus letras. */
export function medir(pedido: Pedido) {
  const { resolucion, limiteVideo, columnas } = pedido;
  const video = multiploDe4(pedido, resolucion || limiteVideo || 1440);
  return {
    imagen: resolucion ? multiploDe4(pedido, resolucion) : imagenFina(pedido),
    video,
    // El MP4 necesita espacio para los trazos y el submuestreo de color 4:2:0.
    columnasVideo: Math.min(columnas, Math.max(1, Math.floor(video[0] / 9))),
  };
}
export type Medidas = ReturnType<typeof medir>;
