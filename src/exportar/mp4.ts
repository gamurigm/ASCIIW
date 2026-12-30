import { elegirCodec, FPS } from './codec';
import type { Cuadro } from './cuadros';
import { respiro } from './respiro';

function cargarMuxer() {
  if (window.Mp4Muxer) return;
  return new Promise<void>((ok, mal) => {
    document.head.append(
      Object.assign(document.createElement('script'), {
        src: 'mp4-muxer.js',
        onload: () => ok(),
        onerror: () =>
          mal(
            Error(
              'No se pudo cargar el creador de video. Comprueba que mp4-muxer.js esté junto al editor.',
            ),
          ),
      }),
    );
  });
}

const tiempoCuadro = (i: number) => Math.round((i * 1e6) / FPS);

interface Exportacion {
  w: number;
  h: number;
  total: number;
  lienzo: HTMLCanvasElement;
  cuadros: AsyncGenerator<Cuadro>;
  /** Deja en el lienzo el cuadro número i. */
  dibujar: (cuadro: Cuadro, i: number) => void;
  avance: (fraccion: number) => void;
  cancelado: () => boolean;
}
export async function crearMp4({
  w,
  h,
  total,
  lienzo,
  cuadros,
  dibujar,
  avance,
  cancelado,
}: Exportacion) {
  let codificador: VideoEncoder | undefined,
    fallo: DOMException | undefined,
    avisar: () => void = () => {};
  try {
    await cargarMuxer();
    const { Mp4Muxer } = window;
    if (!Mp4Muxer) throw Error('Falta el módulo MP4.');
    // 0,8 bits por píxel: medido, con menos se ensucian las letras y con más no se nota.
    // El MP4 se guarda en memoria. Limitar el presupuesto medio a 240 MB en clips largos.
    const bitrate = Math.min(55e6, Math.round((240e6 * 8 * FPS) / total), Math.round(w * h * FPS * 0.8));
    const config = await elegirCodec({
      width: w,
      height: h,
      framerate: FPS,
      bitrate,
      bitrateMode: 'variable',
    });
    const destino = new Mp4Muxer.ArrayBufferTarget();
    const muxer = new Mp4Muxer.Muxer({
      target: destino,
      fastStart: 'in-memory',
      video: { codec: config.codec[0] === 'a' ? 'avc' : 'vp9', width: w, height: h, frameRate: FPS },
    });
    codificador = new VideoEncoder({
      output: (c, m) => muxer.addVideoChunk(c, m),
      error: (e) => {
        fallo = e;
        avisar();
      },
    });
    codificador.ondequeue = () => avisar();
    codificador.configure(config);

    let ultimoRespiro = performance.now();
    for (let i = 0; i < total && !cancelado(); i++) {
      const cuadro: Cuadro = (await cuadros.next()).value;
      try {
        dibujar(cuadro, i);
      } finally {
        cuadro.muestra?.close();
      }
      const timestamp = tiempoCuadro(i);
      const f = new VideoFrame(lienzo, { timestamp, duration: tiempoCuadro(i + 1) - timestamp });
      try {
        codificador.encode(f, { keyFrame: i % (FPS * 2) === 0 });
      } finally {
        f.close();
      }
      // Una cola corta mantiene baja la memoria del celular.
      while (codificador.encodeQueueSize > 3 && !fallo)
        await new Promise<void>((r) => {
          avisar = r;
        });
      if (fallo) throw Error('El dispositivo no pudo crear el video. Elige una resolución menor.');
      if (performance.now() - ultimoRespiro > 33 || i + 1 === total) {
        avance((i + 1) / total);
        await respiro();
        ultimoRespiro = performance.now();
      }
    }
    if (cancelado()) throw Error('Video cancelado.');
    await codificador.flush();
    muxer.finalize();
    return new Blob([destino.buffer], { type: 'video/mp4' });
  } finally {
    if (codificador && codificador.state !== 'closed') codificador.close();
    await cuadros.return(undefined);
  }
}
