import { BlobSource, Input, MP4, VideoSampleSink, type VideoSample } from 'mediabunny';
import type { Medio } from '../medios/medio';
import { FPS } from './codec';
import { respiro } from './respiro';

export interface Cuadro {
  /** Falso si se ve lo mismo que en el anterior. */
  cambia: boolean;
  /** Imagen ya decodificada. Quien la recibe la cierra. Sin ella, se dibuja el medio. */
  muestra?: VideoSample;
}

async function* secuencia(archivo: File, total: number, inicio: number, velocidad: number) {
  const input = new Input({ source: new BlobSource(archivo), formats: [MP4] });
  try {
    const pista = await input.getPrimaryVideoTrack();
    if (!pista || !(await pista.canDecode())) return;
    function* tiempos() {
      for (let i = 0; i < total; i++) yield inicio + ((i + 0.5) * velocidad) / FPS;
    }
    yield* new VideoSampleSink(pista).samplesAtTimestamps(tiempos());
  } catch {
    /* El elemento video permite continuar con otros formatos y códecs. */
  } finally {
    input.dispose();
  }
}

// Chrome avisa que llegó al instante pedido un poco antes de tener ese cuadro. Se reconoce porque sigue el anterior.
const marca = (video: HTMLVideoElement) => {
  try {
    const f = new VideoFrame(video),
      t = f.timestamp;
    f.close();
    return t;
  } catch {
    return Number.NaN;
  }
};

async function irA(video: HTMLVideoElement, segundo: number, anterior: number) {
  await new Promise<void>((ok, mal) => {
    video.onseeked = () => ok();
    video.onerror = () => mal(new Error('El video está dañado.'));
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

/** Entrega los cuadros en orden. Lee el MP4 en secuencia y, si no se puede, busca cada cuadro en el reproductor. */
export async function* leerCuadros(
  { video, archivo }: Medio,
  total: number,
  inicio = 0,
  velocidad = 1,
): AsyncGenerator<Cuadro> {
  const muestras =
    video && archivo && window.VideoDecoder ? secuencia(archivo, total, inicio, velocidad) : undefined;
  let anterior = Number.NaN;
  try {
    for (let i = 0; i < total; i++) {
      const muestra = (await muestras?.next())?.value;
      if (muestra) yield { cambia: true, muestra };
      else if (video) {
        const actual = await irA(
          video,
          Math.min(inicio + ((i + 0.5) * velocidad) / FPS, video.duration),
          anterior,
        );
        const cambia = actual !== anterior || !actual;
        anterior = actual;
        yield { cambia };
      } else yield { cambia: i === 0 };
    }
  } finally {
    await muestras?.return();
  }
}
