import type { VideoSample } from 'mediabunny';
import { cuadricula } from '../exportar/medidas';
import type { Medio } from '../medios/medio';
import { crearMotor, type Toma } from '../motor/motor';
import { PALETAS } from '../motor/paletas';
import { campo, numero } from './controles';

/** Une el medio abierto, los controles y el motor: lo que se ve es lo que se guarda. */
export function crearDibujo(gl: WebGL2RenderingContext) {
  const celdas = document.createElement('canvas'),
    mini = celdas.getContext('2d', { alpha: false })!;
  let motor = crearMotor(gl),
    letras: string[],
    medio: Medio | undefined;

  function cargarLetras() {
    letras = motor.cargarLetras(campo('juego').value || campo('propios').value);
  }
  cargarLetras();

  // Un punto por letra: es todo lo que necesita la GPU, aunque la foto tenga 12 megapíxeles.
  function muestrear(columnas = numero('columnas'), muestra?: VideoSample) {
    if (!medio) throw Error('Abre una imagen o un video.');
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
    motor.cargarCeldas(celdas);
  }

  return {
    gl,
    cargarLetras,
    /** Toma los colores del medio. Hace falta antes de pintar si cambió el medio o las columnas. */
    muestrear,
    get medio() {
      return medio;
    },
    cambiarMedio(nuevo: Medio) {
      medio?.cerrar();
      medio = nuevo;
    },
    pintar(toma: Toma) {
      const color = numero('color'),
        tinta = campo('tinte').value;
      motor.pintar(toma, {
        efecto: numero('lluvia'),
        intensidad: numero('intensidad') / 100,
        brillo: numero('brillo') / 100,
        contraste: numero('contraste') / 100,
        viveza: numero('viveza') / 100,
        tinta,
        unColor: color === 1 || color === 2,
        paleta:
          color === 2 ? [campo('tinte2').value, tinta] : PALETAS.find((p) => p.id === color)?.colores,
      });
    },
    /** Momento del bucle, de 0 a 1, para un reloj en milisegundos. */
    fase(ahora: number) {
      const ms = (medio?.video ? 10 : numero('segundos')) * 1000;
      return (ahora % ms) / ms;
    },
    texto() {
      muestrear();
      const { width: nx, height: ny } = celdas;
      const px = mini.getImageData(0, 0, nx, ny).data,
        b = numero('brillo') / 100,
        k = numero('contraste') / 100;
      const nivel = (v: number) => Math.min(1, Math.max(0, ((v / 255 - 0.5) * k + 0.5) * b));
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
      cargarLetras();
    },
  };
}
export type Dibujo = ReturnType<typeof crearDibujo>;
