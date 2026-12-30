import type { Medidas } from '../exportar/medidas';
import { $, campo, decir, numero } from './controles';

interface Estado {
  esVideo: boolean;
  medidas: Medidas;
  /** Mayor resolución que el dispositivo reproduce fluida. 0 si no se sabe. */
  limiteVideo: number;
}

/** Muestra en el panel los valores, las opciones que aplican y las medidas de salida. */
export function crearPanel(estado: () => Estado) {
  let ocupado = false;

  function refrescar() {
    const quieto = numero('lluvia') === 0,
      { esVideo, medidas, limiteVideo } = estado();
    campo('v-columnas').value = campo('columnas').value;
    for (const id of ['brillo', 'contraste', 'intensidad', 'viveza'])
      campo('v-' + id).value = campo(id).value + ' %';
    $('caja-intensidad').hidden = quieto;
    $('caja-propios').hidden = campo('juego').value !== '';
    const color = campo('color').value;
    $('caja-viveza').hidden = color !== '0';
    $('caja-tinte').hidden = color !== '1' && color !== '2';
    $('tinte2').hidden = color !== '2';
    $('caja-segundos').hidden = esVideo || quieto;
    const sinVideo = !esVideo && quieto;
    $('g-video').disabled = !ocupado && sinVideo;
    if (ocupado) return;
    const linea = (que: string, [w, h]: number[], columnas: number) =>
      `${que}: ${w} × ${h}, ${columnas} letras por fila.`;
    const partes = [linea('Imagen', medidas.imagen, numero('columnas'))];
    if (!sinVideo) {
      partes.push(linea('Video', medidas.video, medidas.columnasVideo));
      if (limiteVideo && numero('resolucion') > limiteVideo)
        partes.push(`Este dispositivo solo reproduce fluido hasta ${limiteVideo}p.`);
    }
    decir(partes.join(' '));
  }

  function habilitar(si: boolean, conVideo: boolean) {
    for (const e of $('panel').elements)
      if (
        e instanceof HTMLButtonElement ||
        e instanceof HTMLInputElement ||
        e instanceof HTMLSelectElement
      )
        e.disabled = !si && !(conVideo && e.id === 'g-video');
    $('g-video').textContent = conVideo ? 'Cancelar' : 'Guardar video';
    $('avance').hidden = !conVideo;
    $('avance').value = 0;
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
