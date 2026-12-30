import type { Plataforma } from './plataforma';

const PARTE = 3 << 19;

/** Dentro de la app, por el puente que ofrece App.java. */
export const android: Plataforma = {
  disponible: () => !!window.Android,
  // Pasa el archivo a la Galería por partes para no llenar la memoria.
  async guardar(archivo, blob) {
    const puente = window.Android!;
    let completo = false,
      guardado = false;
    try {
      if (!puente.abrir(archivo, blob.type))
        throw new Error('No se pudo abrir el archivo en la Galería.');
      for (let i = 0; i < blob.size; i += PARTE) {
        const url = await new Promise<string>((ok, mal) => {
          const lector = new FileReader();
          lector.onerror = () => mal(new Error('No se pudo leer la imagen o el video para guardarlo.'));
          lector.onload = () => ok(lector.result as string);
          lector.readAsDataURL(blob.slice(i, i + PARTE));
        });
        if (!puente.escribir(url.slice(url.indexOf(',') + 1)))
          throw new Error('No se pudo guardar. Revisa el espacio libre.');
      }
      completo = true;
    } finally {
      guardado = puente.cerrar(completo);
    }
    if (!guardado) throw new Error('No se pudo guardar. Revisa el espacio libre.');
    return 'Guardado en la Galería, álbum ASCIIW.';
  },
  copiar: async (texto) => window.Android!.copiar(texto),
  trabajo: (avance) => window.Android!.trabajo(avance),
  avisos: () => window.Android!.avisos(),
  espera: 'Puedes salir de la app: seguirá trabajando.',
};
