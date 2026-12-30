let turnos = 0;
// Sin argumento lee el último archivo. Con uno lo guarda, y con null lo olvida.
function memoria(archivo?: File | null) {
  return new Promise<File | null | undefined>((ok, mal) => {
    const base = indexedDB.open('asciiw');
    base.onupgradeneeded = () => base.result.createObjectStore('archivos');
    base.onerror = () => mal(base.error!);
    base.onsuccess = () => {
      const t = base.result.transaction('archivos', archivo === undefined ? 'readonly' : 'readwrite'),
        s = t.objectStore('archivos');
      const p = archivo === undefined ? s.get('ultimo') : s.put(archivo, 'ultimo');
      t.oncomplete = () => {
        base.result.close();
        ok(p.result instanceof File ? p.result : null);
      };
      t.onabort = () => {
        base.result.close();
        mal(t.error!);
      };
    };
  });
}

export async function recordar(archivo: File) {
  const turno = ++turnos,
    PARTE = 8 << 20,
    partes = [];
  try {
    // Android solo presta el archivo mientras la app sigue abierta. Se copia por partes para no llenar la memoria.
    for (let i = 0; i < archivo.size; i += PARTE)
      partes.push(new Blob([await archivo.slice(i, i + PARTE).arrayBuffer()]));
    if (turno === turnos) await memoria(new File(partes, archivo.name, { type: archivo.type }));
  } catch {
    // Sin espacio es mejor no recordar nada que volver con una foto anterior.
    if (turno === turnos) memoria(null).catch(() => {});
  }
}

export const recuperar = () => memoria();
