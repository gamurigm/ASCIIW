import { navegador } from './navegador';
import type { Plataforma } from './plataforma';

let descargas: Descargas | null = null;

/** Página alojada como artefacto: los archivos se entregan con el permiso de descargas. */
export const claude: Plataforma = {
  ...navegador,
  disponible: () => !!window.claude?.use,
  async guardar(archivo, blob) {
    descargas ||= await window.claude!.use('downloads');
    if (!descargas)
      throw new Error('Esta vista no permite guardar archivos. Abre la página en el navegador.');
    try {
      await descargas.save({ filename: archivo, data: blob });
      return `Guardado: ${archivo}`;
    } catch (e) {
      const code = e && typeof e === 'object' && 'code' in e ? e.code : null;
      if (code === 'declined') throw new Error('No se guardó.');
      if (code === 'too_large') throw new Error('El archivo es demasiado grande. Baja la resolución.');
      throw new Error('No se pudo guardar aquí. Abre la página en el navegador.');
    }
  },
};
