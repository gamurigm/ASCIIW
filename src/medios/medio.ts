/** Foto o video abierto. */
export interface Medio {
  fuente: ImageBitmap | HTMLCanvasElement | HTMLVideoElement;
  /** La misma fuente, solo si es un video. */
  video?: HTMLVideoElement;
  /** Archivo original, para exportar el video o añadir el medio al montaje. */
  archivo?: File;
  ancho: number;
  alto: number;
  nombre: string;
  /** Libera la memoria. Después no se puede dibujar. */
  cerrar(): void;
}

export async function abrirMedio(archivo: File): Promise<Medio> {
  const nombre = archivo.name.replace(/\.[^.]*$/, '') || 'ascii';
  if (!archivo.type.startsWith('video/')) {
    const foto = await createImageBitmap(archivo);
    return { archivo, fuente: foto, ancho: foto.width, alto: foto.height, nombre, cerrar: () => foto.close() };
  }
  const video = Object.assign(document.createElement('video'), {
    muted: true,
    loop: true,
    playsInline: true,
    src: URL.createObjectURL(archivo),
  });
  const cerrar = () => {
    video.pause();
    URL.revokeObjectURL(video.src);
  };
  try {
    await new Promise<void>((ok, mal) => {
      video.onloadeddata = () => ok();
      video.onerror = mal;
      video.load();
    });
    if (!video.videoWidth) throw new Error('sin imagen');
  } catch (error) {
    cerrar();
    throw error;
  }
  video.play().catch(() => {});
  return {
    fuente: video,
    video,
    archivo,
    ancho: video.videoWidth,
    alto: video.videoHeight,
    nombre,
    cerrar,
  };
}
