import { respiro } from './respiro';
import { Input, BlobSource, MP4, VideoSampleSink, type VideoSample } from 'mediabunny';

async function* secuencia(archivo: File, total: number) {
  const input = new Input({ source: new BlobSource(archivo), formats: [MP4] });
  try {
    const pista = await input.getPrimaryVideoTrack();
    if (!pista || !(await pista.canDecode())) return;
    const tiempos = Array.from({ length: total }, (_, i) => (i + 0.5) / FPS);
    yield* new VideoSampleSink(pista).samplesAtTimestamps(tiempos);
  } catch {
    /* El elemento video permite continuar con otros formatos y códecs. */
  } finally {
    input.dispose();
  }
}

export const FPS = 30;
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

async function elegirCodec(base: Omit<VideoEncoderConfig, 'codec'>) {
  const h264 = ['avc1.640033', 'avc1.4d0033', 'avc1.420033', 'avc1.640028', 'avc1.42e028'].map(
    (codec) => ({ codec, avc: { format: 'avc' as const } }),
  );
  // En Windows, con el equipo cargado, el chip de video devuelve cuadros con zonas negras. Por software salen bien.
  const seguros = navigator.userAgent.includes('Windows')
    ? h264.map((c) => ({ ...c, hardwareAcceleration: 'prefer-software' as const }))
    : [];
  for (const c of [...seguros, ...h264, { codec: 'vp09.00.51.08' }]) {
    const config: VideoEncoderConfig = { ...base, ...c };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config;
  }
  throw Error('Este dispositivo no crea video a esa resolución. Elige una menor.');
}

// Chrome avisa que llegó al instante pedido un poco antes de tener ese cuadro. Se reconoce porque sigue el anterior.
const marca = (video: HTMLVideoElement) => {
  try {
    const f = new VideoFrame(video),
      t = f.timestamp;
    f.close();
    return t;
  } catch {
    return NaN;
  }
};

async function irA(video: HTMLVideoElement, segundo: number, anterior: number) {
  await new Promise<void>((ok, mal) => {
    video.onseeked = () => ok();
    video.onerror = () => mal(Error('El video está dañado.'));
    video.currentTime = segundo;
  });
  // Un video de menos cuadros por segundo repite de verdad: por eso la espera es corta.
  let actual = marca(video);
  for (let n = 0; n < 3 && !document.hidden && actual === anterior; n++) {
    await respiro();
    actual = marca(video);
  }
  return actual;
}

const tiempoCuadro = (i: number) => Math.round((i * 1e6) / FPS);

interface Exportacion {
  archivoVideo?: File;
  w: number;
  h: number;
  duracion: number;
  lienzo: HTMLCanvasElement;
  video: HTMLVideoElement | null;
  dibujar: (fase: number, actualizar: boolean, muestra?: VideoSample) => void;
  avance: (fraccion: number) => void;
  cancelado: () => boolean;
}
export async function crearMp4({
  w,
  h,
  duracion,
  lienzo,
  video,
  dibujar,
  avance,
  archivoVideo,
  cancelado,
}: Exportacion) {
  await cargarMuxer();
  const { Mp4Muxer } = window;
  if (!Mp4Muxer) throw Error('Falta el módulo MP4.');
  let muestras: ReturnType<typeof secuencia> | undefined;
  let codificador: VideoEncoder | undefined,
    fallo: DOMException | undefined,
    avisar: () => void = () => {};
  try {
    const total = Math.max(1, Math.round(duracion * FPS)),
      vuelta = video ? 10 * FPS : total;

    // El MP4 se guarda en memoria. Limitar el presupuesto medio a 240 MB en clips largos.
    const bitrate = Math.min(55e6, Math.round((240e6 * 8) / duracion), Math.round(w * h * FPS * 0.4));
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

    if (archivoVideo && window.VideoDecoder) muestras = secuencia(archivoVideo, total);
    let cuadroFuente = NaN,
      ultimoRespiro = performance.now();
    for (let i = 0; i < total && !cancelado(); i++) {
      let actualizar = i === 0;
      const muestra = (await muestras?.next())?.value;
      if (muestra) {
        try {
          dibujar((i % vuelta) / vuelta, true, muestra);
        } finally {
          muestra.close();
        }
      } else {
        if (video) {
          const actual = await irA(video, Math.min((i + 0.5) / FPS, video.duration), cuadroFuente);
          actualizar = actual !== cuadroFuente || !actual;
          cuadroFuente = actual;
        }
        dibujar((i % vuelta) / vuelta, actualizar);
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
    await muestras?.return();
  }
}
