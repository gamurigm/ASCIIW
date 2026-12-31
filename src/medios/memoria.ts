let turnos = 0;
let pendiente = Promise.resolve(true);
// El ejemplo tiene capa propia incluso cuando se omite un archivo que no se pudo abrir.
function memoria(archivo?: File, trazos?: ImageData | null, ejemplo = false) {
  return new Promise<{ archivo?: File; trazos?: ImageData }>((ok, mal) => {
    const base = indexedDB.open('asciiw');
    base.onupgradeneeded = () => base.result.createObjectStore('archivos');
    base.onerror = () => mal(base.error!);
    base.onsuccess = () => {
      const leer = archivo === undefined && trazos === undefined;
      const t = base.result.transaction('archivos', leer ? 'readonly' : 'readwrite'),
        s = t.objectStore('archivos');
      const p = leer ? s.get('ultimo') : undefined;
      const capa = leer ? s.get('trazos') : undefined;
      const demo = leer ? s.get('ejemplo') : undefined;
      if (archivo !== undefined) s.put(archivo, 'ultimo');
      if (!leer) s.put(trazos ?? null, ejemplo ? 'ejemplo' : 'trazos');
      t.oncomplete = () => {
        base.result.close();
        ok({ archivo: p?.result, trazos: p?.result ? capa?.result : demo?.result });
      };
      t.onabort = () => {
        base.result.close();
        mal(t.error!);
      };
    };
  });
}

export function recordar(archivo: File) {
  pendiente = copiar(archivo);
  return pendiente;
}

export async function copiaLocal(archivo: File, vigente = () => true) {
  const PARTE = 8 << 20,
    partes = [];
  // Android solo presta el archivo mientras la app sigue abierta. Se copia por partes para no llenar la memoria.
  for (let i = 0; i < archivo.size; i += PARTE) {
    if (!vigente()) throw new Error('Importación cancelada.');
    partes.push(new Blob([await archivo.slice(i, i + PARTE).arrayBuffer()]));
  }
  return new File(partes, archivo.name, { type: archivo.type });
}

async function copiar(archivo: File) {
  const turno = ++turnos;
  try {
    const local = await copiaLocal(archivo, () => turno === turnos);
    if (turno !== turnos) return false;
    await memoria(local);
    return true;
  } catch {
    return false;
  }
}

export async function guardarTrazos(ejemplo: boolean, capa?: HTMLCanvasElement) {
  const turno = turnos;
  if (!(await pendiente) || turno !== turnos) return false;
  const datos = capa?.getContext('2d')?.getImageData(0, 0, capa.width, capa.height);
  await memoria(undefined, datos ?? null, ejemplo);
  return true;
}

export const recuperar = () => memoria();
