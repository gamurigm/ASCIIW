import wasm from './png.wasm';

/** Pasa una franja de WebGL (RGBA, de abajo arriba) a filas de PNG (RGB, de arriba abajo). */
export interface Conversor {
  /** Aquí se escribe la franja antes de convertir. */
  px: Uint8Array<ArrayBuffer>;
  /** El resultado vale hasta la siguiente llamada. Cada fila empieza con su filtro de PNG: 0, tal cual; 2, diferencia con la de arriba. */
  convertir(filas: number): Uint8Array<ArrayBuffer>;
}

async function conRust(w: number, h: number): Promise<Conversor> {
  const { instance } = await WebAssembly.instantiate(wasm);
  const { memory, rgb } = instance.exports as {
    memory: WebAssembly.Memory;
    rgb: (src: number, dst: number, w: number, h: number) => void;
  };
  const bytes = w * h * 4;
  const inicio = memory.grow(Math.ceil((bytes + (w * 3 + 1) * h) / 65536)) * 65536;
  return {
    px: new Uint8Array(memory.buffer, inicio, bytes),
    convertir(n) {
      rgb(inicio, inicio + bytes, w, n);
      return new Uint8Array(memory.buffer, inicio + bytes, (w * 3 + 1) * n);
    },
  };
}

/** Respaldo sin filtro: la imagen es la misma, solo pesa más. */
function conTypeScript(w: number, h: number): Conversor {
  const px = new Uint8Array(w * h * 4);
  return {
    px,
    convertir(n) {
      const filas = new Uint8Array((w * 3 + 1) * n);
      for (let f = n - 1, k = 0; f >= 0; f--) {
        k++;
        for (let i = f * w * 4, fin = i + w * 4; i < fin; i += 4) {
          filas[k++] = px[i];
          filas[k++] = px[i + 1];
          filas[k++] = px[i + 2];
        }
      }
      return filas;
    },
  };
}

/** Usa Rust con SIMD y, si el dispositivo no lo admite, TypeScript. */
export const crearConversor = (w: number, h: number) => conRust(w, h).catch(() => conTypeScript(w, h));
