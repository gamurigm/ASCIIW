import {
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  type StreamTargetChunk,
} from 'mediabunny';
import { elegirCodec, FPS } from './codec';
import type { Cuadro } from './cuadros';
import { respiro } from './respiro';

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
  // El navegador guarda cada trozo fuera de la memoria de la página, y en disco cuando son muchos.
  // shortcut: en Android caben hasta el 6 % del almacenamiento del teléfono. Si no alcanza, escribir directo en la Galería.
  let mp4 = new Blob();
  const destino = new WritableStream<StreamTargetChunk>({
    async write({ data, position }) {
      mp4 = new Blob([mp4.slice(0, position), data, mp4.slice(position + data.length)], {
        type: 'video/mp4',
      });
      // Leerlo espera a que quede guardado. Si no hay sitio falla aquí, y no al final con todo el trabajo hecho.
      await mp4.slice(position, position + 1).arrayBuffer();
    },
  });
  // Con el índice al principio, el video empieza a verse sin descargarse entero.
  const salida = new Output({
    format: new Mp4OutputFormat({ fastStart: 'reserve' }),
    target: new StreamTarget(destino, { chunked: true }),
  });
  const sinCodificar = () => {
    throw new Error('El dispositivo no pudo crear el video. Elige una resolución menor.');
  };
  try {
    // En clips largos el archivo no pasa de unos 2 GB, para poder enviarlo.
    const tasa = (bits: number, tope: number) =>
      Math.min(tope, Math.round((2e9 * 8 * FPS) / total), Math.round(w * h * FPS * bits));
    const segura = tasa(0.8, 55e6);
    const { codec, hardwareAcceleration } = await elegirCodec({
      width: w,
      height: h,
      framerate: FPS,
      bitrate: segura,
    });
    // 1,8 bits por píxel: medido por software, con menos se ensucian las letras y con más ya no mejora.
    // El chip de video no siempre los aguanta, y en un Galaxy A17 la mejora no llega a 1 dB.
    const bitrate = hardwareAcceleration ? tasa(1.8, 240e6) : segura;
    const pista = new CanvasSource(lienzo, {
      codec: codec.startsWith('avc') ? 'avc' : 'vp9',
      fullCodecString: codec,
      hardwareAcceleration,
      quality: new Quality({ bitrate }),
    });
    salida.addVideoTrack(pista, { frameRate: FPS, maximumPacketCount: total });
    await salida.start();

    let ultimoRespiro = performance.now();
    for (let i = 0; i < total && !cancelado(); i++) {
      const cuadro: Cuadro = (await cuadros.next()).value;
      try {
        dibujar(cuadro, i);
      } finally {
        cuadro.muestra?.close();
      }
      await pista.add(i / FPS, 1 / FPS).catch(sinCodificar);
      if (performance.now() - ultimoRespiro > 33 || i + 1 === total) {
        avance((i + 1) / total);
        await respiro();
        ultimoRespiro = performance.now();
      }
    }
    if (cancelado()) throw new Error('Video cancelado.');
    await salida.finalize().catch(sinCodificar);
    return mp4;
  } finally {
    if (salida.state !== 'finalized') await salida.cancel();
    await cuadros.return(undefined);
  }
}
