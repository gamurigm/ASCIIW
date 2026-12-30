import type { Medidas } from '../exportar/medidas';
import { PALETAS } from '../motor/paletas';
import { $, campo, decir, numero } from './controles';

interface Estado {
  esVideo: boolean;
  medidas: Medidas;
  /** Mayor resolución que el dispositivo reproduce fluida. 0 si no se sabe. */
  limiteVideo: number;
}

function habilitar(si: boolean, conVideo: boolean) {
  for (const e of $('panel').elements)
    if (
      e instanceof HTMLButtonElement ||
      e instanceof HTMLInputElement ||
      e instanceof HTMLSelectElement
    )
      e.disabled = !si && !(conVideo && e.id === 'g-video');
  $('accion-video').textContent = conVideo ? 'Cancelar' : 'Guardar video';
  $('avance').hidden = !conVideo;
  $('avance').value = 0;
}

/** Muestra en el panel los valores, las opciones que aplican y las medidas de salida. */
export function crearPanel(estado: () => Estado) {
  let ocupado = false;

  function refrescar() {
    const quieto = numero('lluvia') === 0,
      { esVideo, medidas, limiteVideo } = estado();
    for (const barra of $('panel').querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      const { id, value, min, max } = barra;
      campo('v-' + id).value = value + (id === 'columnas' ? '' : ' %');
      barra.style.setProperty(
        '--nivel',
        ((Number(value) - Number(min)) * 100) / (Number(max) - Number(min)) + '%',
      );
    }
    $('caja-intensidad').hidden = quieto;
    $('caja-propios').hidden = campo('juego').value !== '';
    const color = campo('color').value;
    $('caja-viveza').hidden = color !== '0';
    $('caja-tinte').hidden = color !== '1' && color !== '2';
    $('tinte2').hidden = color !== '2';
    const paleta = PALETAS.find((p) => p.id === Number(color));
    $('muestra').hidden = !paleta;
    if (paleta)
      $('degradado').style.background = `linear-gradient(to right, ${paleta.colores.join(',')})`;
    $('caja-segundos').hidden = esVideo || quieto;
    const sinVideo = !esVideo && quieto;
    $('opciones-video').hidden = sinVideo;
    $('con-audio').hidden = !esVideo;
    $('g-video').disabled = !ocupado && sinVideo;
    if (ocupado) return;
    const linea = (que: string, [w, h]: number[], columnas: number) =>
      `${que}: ${w} × ${h}, ${columnas} letras por fila.`;
    const partes = [linea('Imagen', medidas.imagen, numero('columnas'))];
    if (!sinVideo) {
      partes.push(linea('Video', medidas.video, medidas.columnasVideo));
      if (limiteVideo && numero('resolucion') > limiteVideo)
        partes.push(`Este dispositivo solo reproduce fluido hasta ${limiteVideo}p.`);
    } else partes.push('Elige un movimiento para guardar un video.');
    decir(partes.join('\n'));
  }

  return {
    refrescar,
    get ocupado() {
      return ocupado;
    },
    /** Con un video en curso, su botón queda activo para cancelar. */
    bloquear(conVideo: boolean) {
      ocupado = true;
      habilitar(false, conVideo);
    },
    /** Conserva el último mensaje. */
    desbloquear() {
      const mensaje = $('estado').textContent;
      ocupado = false;
      habilitar(true, false);
      refrescar();
      decir(mensaje);
    },
    avanzar(fraccion: number) {
      $('avance').value = fraccion;
    },
  };
}
export type Panel = ReturnType<typeof crearPanel>;
