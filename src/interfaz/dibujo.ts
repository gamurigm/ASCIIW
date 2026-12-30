import type { VideoSample } from 'mediabunny';
import { cuadricula } from '../exportar/medidas';
import type { Medio } from '../medios/medio';
import { crearMotor, type Toma } from '../motor/motor';
import type { Ajustes } from './ajustes';
import { crearPintura } from './pincel';

/** Une el medio abierto, los ajustes y el motor: lo que se ve es lo que se guarda. */
export function crearDibujo(gl: WebGL2RenderingContext, ajustes: Ajustes) {
  const celdas = document.createElement('canvas'),
    mini = celdas.getContext('2d', { alpha: false })!;
  let motor = crearMotor(gl),
    pintura = crearPintura(),
    letras = motor.cargarLetras(ajustes.caracteres),
    medio: Medio | undefined;

  // Un punto por letra: es todo lo que necesita la GPU, aunque la foto tenga 12 megapíxeles.
  function muestrear(columnas = ajustes.columnas, muestra?: VideoSample) {
    if (!medio) throw new Error('Abre una imagen o un video.');
    const [nx, ny] = cuadricula(medio.ancho, medio.alto, columnas);
    if (celdas.width !== nx || celdas.height !== ny) {
      celdas.width = nx;
      celdas.height = ny;
    }
    mini.fillStyle = '#000';
    mini.fillRect(0, 0, nx, ny);
    mini.imageSmoothingQuality = 'high';
    if (muestra) muestra.draw(mini, 0, 0, nx, ny);
    else mini.drawImage(medio.fuente, 0, 0, nx, ny);
    if (pintura.capa) mini.drawImage(pintura.capa, 0, 0, nx, ny);
    motor.cargarCeldas(celdas);
  }

  return {
    gl,
    get pintura() {
      return pintura;
    },
    get ajustes() {
      return ajustes;
    },
    ajustar(nuevos: Ajustes) {
      if (nuevos.caracteres !== ajustes.caracteres) letras = motor.cargarLetras(nuevos.caracteres);
      ajustes = nuevos;
    },
    /** Toma los colores del medio. Hace falta antes de pintar si cambió el medio o las columnas. */
    muestrear,
    get medio() {
      return medio;
    },
    cambiarMedio(nuevo: Medio) {
      medio?.cerrar();
      pintura = crearPintura();
      medio = nuevo;
    },
    pintar: (toma: Toma) => motor.pintar(toma, ajustes.estilo),
    /** Momento del bucle, de 0 a 1, para un reloj en milisegundos. */
    fase(ahora: number) {
      const ms = (medio?.video ? 10 : ajustes.segundos) * 1000;
      return (ahora % ms) / ms;
    },
    texto() {
      muestrear();
      const { width: nx, height: ny } = celdas,
        { brillo, contraste } = ajustes.estilo;
      const px = mini.getImageData(0, 0, nx, ny).data;
      const nivel = (v: number) =>
        Math.min(1, Math.max(0, ((v / 255 - 0.5) * contraste + 0.5) * brillo));
      let texto = '';
      for (let i = 0; i < nx * ny; i++) {
        const luz =
          0.299 * nivel(px[i * 4]) + 0.587 * nivel(px[i * 4 + 1]) + 0.114 * nivel(px[i * 4 + 2]);
        texto += letras[Math.min(letras.length - 1, Math.floor(luz * letras.length))];
        if ((i + 1) % nx === 0) texto += '\n';
      }
      return texto;
    },
    /** Tras perder el contexto de WebGL no queda nada en la GPU. */
    rehacer() {
      motor = crearMotor(gl);
      letras = motor.cargarLetras(ajustes.caracteres);
    },
  };
}
export type Dibujo = ReturnType<typeof crearDibujo>;
