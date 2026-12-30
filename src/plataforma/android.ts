import type { Plataforma } from './plataforma';

const PARTE = 3 << 19;

export async function enGaleria(
  archivo: string,
  tipo: string,
  crear: (escribir: (datos: Blob, posicion: number) => Promise<void>) => Promise<unknown>,
) {
  const puente = window.Android!;
  let cerrado = false;
  let completo = false,
    guardado = false;
  try {
    if (!puente.abrir(archivo, tipo)) throw new Error('No se pudo abrir el archivo en la Galería.');
    await crear(async (blob, posicion) => {
      for (let i = 0; i < blob.size; i += PARTE) {
        const url = await new Promise<string>((ok, mal) => {
          const lector = new FileReader();
          lector.onerror = () => mal(new Error('No se pudo leer la imagen o el video para guardarlo.'));
          lector.onload = () => ok(lector.result as string);
          lector.readAsDataURL(blob.slice(i, i + PARTE));
        });
        const datos = url.slice(url.indexOf(',') + 1);
        if (cerrado) throw new Error('Se interrumpió el guardado.');
        if (!(puente.escribirEn ? puente.escribirEn(datos, posicion + i) : puente.escribir(datos)))
          throw new Error('No se pudo guardar. Revisa el espacio libre.');
      }
    });
    completo = true;
  } finally {
    cerrado = true;
    guardado = puente.cerrar(completo);
  }
  if (!guardado) throw new Error('No se pudo guardar. Revisa el espacio libre.');
  return 'Guardado en la Galería, álbum ASCIIW.';
}

export const android: Plataforma = {
  disponible: () => !!window.Android,
  guardar: (archivo, blob) => enGaleria(archivo, blob.type, (escribir) => escribir(blob, 0)),
  copiar: async (texto) => window.Android!.copiar(texto),
  trabajo: (avance) => window.Android!.trabajo(avance),
  avisos: () => window.Android!.avisos(),
  espera: 'Puedes salir de la app: seguirá trabajando.',
};
