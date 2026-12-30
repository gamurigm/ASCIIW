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
      throw Error('Esta vista no permite guardar archivos. Abre la página en el navegador.');
    try {
      await descargas.save({ filename: archivo, data: blob });
      return `Guardado: ${archivo}`;
    } catch (e) {
      const code = e && typeof e === 'object' && 'code' in e ? e.code : null;
      throw Error(
        code === 'declined'
          ? 'No se guardó.'
          : code === 'too_large'
            ? 'El archivo es demasiado grande. Baja la resolución.'
            : 'No se pudo guardar aquí. Abre la página en el navegador.',
      );
    }
  },
};
