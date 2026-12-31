import {
  CanvasSource,
  BlobSource,
  Input,
  MP4,
  QTFF,
  MATROSKA,
  WEBM,
  EncodedAudioPacketSource,
  EncodedPacketSink,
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
  mezcla?: (salida: Output) => Promise<((hasta: number) => Promise<void>) | undefined>;
  audio?: File;
  maxima: boolean;
  escribir?: (datos: Blob, posicion: number) => Promise<void>;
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
async function copiarAudio(input: Input, salida: Output) {
  const pista = await input.getPrimaryAudioTrack();
  if (!pista) return;
  const codec = await pista.getCodec(),
    config = await pista.getDecoderConfig();
  if (!codec || !config || !salida.format.getSupportedAudioCodecs().includes(codec))
    throw new Error('Audio incompatible con MP4. Desactiva «Conservar audio original».');
  const { packetCount } = await pista.computePacketStats();
  if (!packetCount) return;
  const fuente = new EncodedAudioPacketSource(codec);
  salida.addAudioTrack(fuente, { maximumPacketCount: packetCount });
  const paquetes = new EncodedPacketSink(pista).packets();
  let siguiente = await paquetes.next();
  let primero = true;
  let cerrado = false;
  return async (hasta: number) => {
    if (cerrado) return;
    while (!siguiente.done && siguiente.value.timestamp < hasta) {
      const paquete = siguiente.value;
      if (paquete.timestamp >= 0) {
        await fuente.add(paquete, primero ? { decoderConfig: config } : undefined);
        primero = false;
      }
      siguiente = await paquetes.next();
    }
    if (siguiente.done) {
      fuente.close();
      cerrado = true;
    }
  };
}
export async function crearMp4({
  mezcla,
  audio,
  maxima,
  escribir,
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
  let falloEscritura = false;
  let mp4 = new Blob();
  const destino = new WritableStream<StreamTargetChunk>({
    async write({ data, position }) {
      if (escribir) {
        try {
          return await escribir(new Blob([data]), position);
        } catch (error) {
          falloEscritura = true;
          throw error;
        }
      }
      // El índice reservado puede ocupar varios bloques antes del primer cuadro.
      const hueco = position > mp4.size ? new Uint8Array(position - mp4.size) : '';
      mp4 = new Blob([mp4.slice(0, position), hueco, data, mp4.slice(position + data.length)], {
        type: 'video/mp4',
      });
      // Leerlo espera a que quede guardado. Si no hay sitio falla aquí, y no al final con todo el trabajo hecho.
      await mp4.slice(position, position + 1).arrayBuffer();
    },
  });
  // Con el índice al principio, el video empieza a verse sin descargarse entero.
  const salida = new Output({
    format: new Mp4OutputFormat({ fastStart: 'reserve' }),
    target: new StreamTarget(destino, { chunked: true, chunkSize: escribir ? 2 ** 20 : undefined }),
  });
  const sinCodificar = () => {
    if (falloEscritura) throw new Error('No se pudo guardar. Revisa el espacio libre.');
    throw new Error('El dispositivo no pudo crear el video. Elige una resolución menor.');
  };
  const input =
    audio && new Input({ source: new BlobSource(audio), formats: [MP4, QTFF, WEBM, MATROSKA] });
  try {
    const limite = maxima ? Infinity : Math.round((2e9 * 8 * FPS) / total);
    const tasa = (bits: number, tope: number) => Math.min(tope, limite, Math.round(w * h * FPS * bits));
    const segura = tasa(maxima ? 1.8 : 1, 55e6);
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
    const sonido = mezcla
      ? await mezcla(salida)
      : input &&
        (await copiarAudio(input, salida).catch(() => {
          throw new Error(
            'No se pudo leer el audio. Desactiva «Conservar audio original» para exportar sin sonido.',
          );
        }));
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
      if (sonido) await sonido((i + 1) / FPS);
      if (performance.now() - ultimoRespiro > 33 || i + 1 === total) {
        avance((i + 1) / total);
        await respiro();
        ultimoRespiro = performance.now();
      }
    }
    if (cancelado()) throw new Error('Video cancelado.');
    await salida.finalize().catch(sinCodificar);
    if (cancelado()) throw new Error('Video cancelado.');
    return mp4;
  } finally {
    input?.dispose();
    if (salida.state !== 'finalized') await salida.cancel();
    await cuadros.return(undefined);
  }
}
