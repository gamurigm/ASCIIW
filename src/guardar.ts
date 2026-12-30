let descargas: Descargas | null = null;
export async function guardar(nombre: string, blob: Blob, extension: 'png' | 'mp4'): Promise<string> {
  const archivo = `${nombre}_ascii.${extension}`;
  if (window.Android) {
    // Dentro de la app: pasa el archivo a la Galería por partes para no llenar la memoria.
    const PARTE = 3 << 19;
    const puente = window.Android;
    let completo = false,
      guardado = false;
    try {
      if (!puente.abrir(archivo, blob.type)) throw Error('No se pudo abrir el archivo en la Galería.');
      for (let i = 0; i < blob.size; i += PARTE) {
        const url = await new Promise<string>((ok, mal) => {
          const lector = new FileReader();
          lector.onerror = () => mal(Error('No se pudo leer la imagen o el video para guardarlo.'));
          lector.onload = () => ok(String(lector.result));
          lector.readAsDataURL(blob.slice(i, i + PARTE));
        });
        if (!puente.escribir(url.slice(url.indexOf(',') + 1)))
          throw Error('No se pudo guardar. Revisa el espacio libre.');
      }
      completo = true;
    } finally {
      guardado = puente.cerrar(completo);
    }
    if (!guardado) throw Error('No se pudo guardar. Revisa el espacio libre.');
    return 'Guardado en la Galería, álbum ASCIIW.';
  }
  if (window.claude?.use) {
    descargas ||= await window.claude.use('downloads');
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
  }
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: archivo,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return `Guardado: ${archivo}`;
}
