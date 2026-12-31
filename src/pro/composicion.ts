import { FPS } from '../exportar/codec';
import { leerCuadros, type Cuadro } from '../exportar/cuadros';
import { medir, cuadricula } from '../exportar/medidas';
import { crearMp4 } from '../exportar/mp4';
import { abrirMedio, type Medio } from '../medios/medio';
import { crearMotor } from '../motor/motor';
import { plataforma } from '../plataforma';
import { enGaleria } from '../plataforma/android';
import { mezclador } from './audio';
import { fin, pose, ganancia, type Clip } from './proyecto';

export interface Recurso {
  medio?: Medio;
  player?: HTMLMediaElement;
  mini?: string;
  cerrar(): void;
}
export async function abrir(c: Clip, refrescar: () => void): Promise<Recurso> {
  if (!c.archivo) return { cerrar() {} };
  if (c.pista === 'Audio') {
    const player = new Audio(URL.createObjectURL(c.archivo));
    const cerrar = () => {
      player.pause();
      URL.revokeObjectURL(player.src);
      player.removeAttribute('src');
      player.load();
    };
    try {
      await new Promise<void>((ok, mal) => {
        player.onloadedmetadata = () => ok();
        player.onerror = mal;
        player.load();
      });
      if (!Number.isFinite(player.duration)) throw new Error('Audio sin duración.');
      return { player, cerrar };
    } catch (e) {
      cerrar();
      throw e;
    }
  }
  const medio = await abrirMedio(c.archivo);
  const player = medio.video;
  if (player) {
    player.pause();
    player.loop = false;
    if (!Number.isFinite(player.duration)) {
      medio.cerrar();
      throw new Error('Video sin duración.');
    }
    player.addEventListener('seeked', refrescar);
    if (c.desde > 0) {
      try {
        await new Promise<void>((ok, mal) => {
          player.onseeked = () => ok();
          player.onerror = mal;
          player.currentTime = c.desde;
        });
      } catch (e) {
        medio.cerrar();
        throw e;
      } finally {
        player.onseeked = null;
        player.onerror = null;
      }
    }
  }
  const mini = document.createElement('canvas');
  mini.width = 96;
  mini.height = 54;
  mini.getContext('2d')!.drawImage(medio.fuente, 0, 0, 96, 54);
  return {
    medio,
    player,
    mini: mini.toDataURL('image/jpeg', 0.75),
    cerrar() {
      medio.cerrar();
      player?.removeEventListener('seeked', refrescar);
      player?.removeAttribute('src');
      player?.load();
    },
  };
}
export function compositor(lienzo: HTMLCanvasElement, recursos: Map<Clip, Recurso>) {
  const ctx = lienzo.getContext('2d', { alpha: false })!;
  const letras = document.createElement('canvas'),
    celdas = document.createElement('canvas');
  const mini = celdas.getContext('2d', { alpha: false })!;
  const gl = letras.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) throw new Error('WebGL 2 no está disponible.');
  const motor = crearMotor(gl);
  let caracteres: string | undefined;
  function medidas(clips: Clip[], resolucion: number) {
    const base = clips.find((c) => c.pista === 'Video') ?? clips.find((c) => c.pista === 'Capa');
    const { ancho, alto } = (base && recursos.get(base)?.medio) || { ancho: 9, alto: 16 };
    return medir({
      ancho,
      alto,
      resolucion,
      limiteVideo: 1080,
      maximo: gl!.getParameter(gl!.MAX_RENDERBUFFER_SIZE),
      columnas: 528,
    }).video;
  }
  const muestras = new Map<Clip, Cuadro>();
  function pintar(clips: Clip[], i: number, original: boolean) {
    const { width: w, height: h } = lienzo;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (const pista of ['Video', 'Capa', 'Texto']) {
      if (original && pista !== 'Video') break;
      for (const c of clips) {
        if (c.pista !== pista || i < c.inicio || i >= fin(c)) continue;
        const local = i - c.inicio;
        const p = pose(c, local);
        const r = recursos.get(c)!;
        const avance = Math.min(1, (local + 1) / (c.solape || Math.min(15, c.cuadros)));
        ctx.save();
        ctx.globalAlpha = original
          ? 1
          : (p.opacidad / 100) * (c.transicion === 'Fundido' || c.transicion === 'Acercar' ? avance : 1);
        ctx.translate(
          original ? w / 2 : w * (p.x / 100 + (c.transicion === 'Deslizar' ? 1 - avance : 0)),
          original ? h / 2 : (h * p.y) / 100,
        );
        const factor = original
          ? 1
          : (p.escala / 100) * (c.transicion === 'Acercar' ? 0.65 + 0.35 * avance : 1);
        ctx.scale(factor, factor);
        if (c.pista === 'Texto') {
          const tam = Math.max(1, Math.min(w * 0.075, h * 0.082));
          ctx.font = 'bold ' + tam + 'px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeStyle = '#000';
          ctx.lineWidth = tam * 0.12;
          ctx.lineJoin = 'round';
          ctx.fillStyle = c.color;
          const lineas = c.texto.split('\n');
          lineas.forEach((l, j) => {
            const y = (j - (lineas.length - 1) / 2) * tam * 1.2;
            ctx.strokeText(l, 0, y, w * 0.94);
            ctx.fillText(l, 0, y, w * 0.94);
          });
        } else if (r.medio) {
          const { ancho, alto, fuente } = r.medio;
          const escala = Math.min(w / ancho, h / alto);
          const a = Math.max(1, Math.round(ancho * escala)),
            b = Math.max(1, Math.round(alto * escala));
          const muestra = muestras.get(c)?.muestra;
          const { estilo, columnas } = c.ajustes;
          if (!original && c.ascii) {
            const [x, y] = cuadricula(ancho, alto, Math.min(columnas, Math.max(1, Math.floor(a / 4))));
            if (celdas.width !== x || celdas.height !== y) {
              celdas.width = x;
              celdas.height = y;
            }
            if (letras.width !== a || letras.height !== b) {
              letras.width = a;
              letras.height = b;
            }
            if (gl!.isContextLost() || gl!.drawingBufferWidth !== a || gl!.drawingBufferHeight !== b)
              throw new Error('No se pudo dibujar. Reduce la resolución.');
            if (caracteres !== c.ajustes.caracteres) {
              caracteres = c.ajustes.caracteres;
              motor.cargarLetras(caracteres);
            }
            if (muestra) muestra.draw(mini, 0, 0, x, y);
            else mini.drawImage(fuente, 0, 0, x, y);
            motor.cargarCeldas(celdas);
            motor.pintar({ w: a, h: b, t: ((i / FPS) % 10) / 10 }, estilo);
            ctx.drawImage(letras, -a / 2, -b / 2);
          } else {
            if (!original)
              ctx.filter =
                'brightness(' +
                estilo.brillo +
                ') contrast(' +
                estilo.contraste +
                ') saturate(' +
                estilo.viveza +
                ')';
            if (muestra) muestra.draw(ctx, -a / 2, -b / 2, a, b);
            else ctx.drawImage(fuente, -a / 2, -b / 2, a, b);
          }
        }
        ctx.restore();
      }
    }
  }
  function sincronizar(i: number, reproducir: boolean, sonido: boolean) {
    for (const [c, { player }] of recursos) {
      if (!player) continue;
      if (i < c.inicio || i >= fin(c)) {
        player.pause();
        continue;
      }
      const seg = (i - c.inicio) / FPS;
      player.playbackRate = c.velocidad;
      player.preservesPitch = false;
      player.volume = ganancia(c, seg);
      player.muted = !sonido || !c.volumen;
      const t = Math.min(player.duration, c.desde + seg * c.velocidad);
      if (Math.abs(player.currentTime - t) > (reproducir ? 0.12 : 0.001)) player.currentTime = t;
      if (!reproducir) player.pause();
      else if (player.paused && !player.ended)
        void player.play().catch(() => {
          player.muted = true;
        });
    }
  }
  async function* cuadros(clips: Clip[], total: number) {
    const lectores = new Map<Clip, ReturnType<typeof leerCuadros>>();
    try {
      for (let i = 0; i < total; i++) {
        try {
          for (const c of clips) {
            const medio = recursos.get(c)?.medio;
            if (!medio?.video || i < c.inicio || i >= fin(c)) continue;
            if (!lectores.has(c)) lectores.set(c, leerCuadros(medio, c.cuadros, c.desde, c.velocidad));
            const paso = await lectores.get(c)!.next();
            if (paso.done) throw new Error('Video incompleto.');
            muestras.set(c, paso.value);
          }
          pintar(clips, i, false);
          yield { cambia: true };
        } finally {
          muestras.forEach((m) => m.muestra?.close());
          muestras.clear();
          for (const [c, lector] of lectores)
            if (i + 1 === fin(c)) {
              await lector.return(undefined);
              lectores.delete(c);
            }
        }
      }
    } finally {
      for (const lector of lectores.values()) await lector.return(undefined);
    }
  }
  async function exportar(
    clips: Clip[],
    total: number,
    resolucion: number,
    audio: boolean,
    avance: (n: number) => void,
    cancelado: () => boolean,
  ) {
    const [w, h] = medidas(clips, resolucion);
    const mezcla = mezclador(clips, total);
    const app = plataforma(),
      nombre = 'ASCIIW-Pro-' + Date.now() + '.mp4';
    const crear = (escribir?: (b: Blob, p: number) => Promise<void>) =>
      crearMp4({
        escribir,
        w,
        h,
        total,
        lienzo,
        cuadros: cuadros(clips, total),
        dibujar() {},
        mezcla: audio ? mezcla.preparar : undefined,
        maxima: true,
        avance,
        cancelado,
      });
    app.avisos();
    app.trabajo(0);
    try {
      lienzo.width = w;
      lienzo.height = h;
      if (window.Android?.escribirEn) return await enGaleria(nombre, 'video/mp4', crear);
      return await app.guardar(nombre, await crear());
    } finally {
      mezcla.cerrar();
      app.trabajo(-1);
    }
  }
  return { medidas, pintar, sincronizar, exportar };
}
