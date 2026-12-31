import { FPS } from '../exportar/codec';
import { leerCuadros } from '../exportar/cuadros';
import type { Medidas } from '../exportar/medidas';
import { crearMp4 } from '../exportar/mp4';
import { crearPng } from '../exportar/png';
import { plataforma } from '../plataforma';
import { enGaleria } from '../plataforma/android';
import { $, decir, numero } from './controles';
import type { Dibujo } from './dibujo';
import type { Panel } from './panel';
import type { Vista } from './vista';

/** Botones de guardar: del dibujo al archivo. */
export function crearExportacion(dibujo: Dibujo, vista: Vista, panel: Panel, medidas: () => Medidas) {
  const { gl } = dibujo;
  let cancelado = false;

  /** Bloquea el panel mientras dura la tarea y muestra cómo terminó. */
  async function trabajar(conVideo: boolean, mensaje: string, tarea: () => Promise<string>) {
    vista.pausar(true);
    panel.bloquear(conVideo);
    plataforma().trabajo(0); // La app sigue trabajando aunque se salga de ella.
    decir(mensaje);
    try {
      decir(await tarea());
    } catch (e) {
      decir(e instanceof Error ? e.message : String(e));
    } finally {
      plataforma().trabajo(-1);
      vista.pausar(false);
      panel.desbloquear();
      vista.refrescar();
    }
  }

  async function crearImagen() {
    const t = dibujo.fase(performance.now());
    dibujo.muestrear();
    const [w, h] = medidas().imagen;
    const png = await crearPng(gl, w, h, (desde, filas) => dibujo.pintar({ w, h, t, desde, filas }));
    return plataforma().guardar(`${dibujo.medio!.nombre}_ascii.png`, png);
  }

  async function crearVideo() {
    const { medio } = dibujo;
    if (!medio) throw new Error('Abre una imagen o un video.');
    const { video } = medio;
    if (video && !Number.isFinite(video.duration))
      throw new Error('Ese video no indica su duración. Conviértelo a MP4 primero.');
    video?.pause();
    const duracion = video ? video.duration : dibujo.ajustes.segundos;
    const total = Math.max(1, Math.round(duracion * FPS)),
      vuelta = video ? 10 * FPS : total;
    const {
        video: [w, h],
        columnasVideo,
      } = medidas(),
      lienzo = $('lienzo');
    let segundo = 0;
    const nombre = `${medio.nombre}_ascii.mp4`;
    const crear = (escribir?: (datos: Blob, posicion: number) => Promise<void>) =>
      crearMp4({
        escribir,
        audio: video && $('audio').checked ? medio.archivo : undefined,
        maxima: numero('calidad') === 1,
        w,
        h,
        total,
        lienzo,
        cuadros: leerCuadros(medio, total),
        cancelado: () => cancelado,
        dibujar({ cambia, muestra }, i) {
          if (cambia) dibujo.muestrear(columnasVideo, muestra);
          if (lienzo.width !== w) lienzo.width = w;
          if (lienzo.height !== h) lienzo.height = h;
          dibujo.pintar({ w, h, t: (i % vuelta) / vuelta });
          if (gl.isContextLost() || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
            throw new Error('Este dispositivo no admite esa resolución. Elige una menor.');
        },
        avance(fraccion) {
          panel.avanzar(fraccion);
          if (Math.floor(fraccion * duracion) > segundo || fraccion === 1) {
            segundo = Math.floor(fraccion * duracion);
            plataforma().trabajo(Math.round(100 * fraccion));
          }
        },
      });
    if (window.Android?.escribirEn) return enGaleria(nombre, 'video/mp4', crear);
    return plataforma().guardar(nombre, await crear());
  }

  return {
    guardarImagen: () => trabajar(false, 'Creando imagen…', crearImagen),
    /** Si ya hay un video en curso, lo cancela. */
    async guardarVideo() {
      if (panel.ocupado) {
        cancelado = true;
        return;
      }
      if (!window.VideoEncoder)
        return decir('Este navegador no crea videos. Usa Chrome, Edge o Safari actualizados.');
      cancelado = false;
      await trabajar(true, 'Creando video. ' + plataforma().espera, async () => {
        plataforma().avisos();
        // Esperar aquí también da tiempo a que Android arranque el servicio antes de cargar el teléfono.
        const pantalla = await navigator.wakeLock?.request('screen').catch(() => null);
        try {
          return await crearVideo();
        } finally {
          void pantalla?.release();
        }
      });
      dibujo.medio?.video?.play().catch(() => {});
    },
  };
}
