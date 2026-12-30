import { respiro } from './respiro';
import wasm from './png.wasm';
async function prepararSimd(w: number, h: number) {
  try {
    const { instance } = await WebAssembly.instantiate(wasm);
    const { memory, rgb } = instance.exports as {
      memory: WebAssembly.Memory;
      rgb: (src: number, dst: number, w: number, h: number) => void;
    };
    const bytes = w * h * 4;
    const inicio = memory.grow(Math.ceil((bytes + (w * 3 + 1) * h) / 65536)) * 65536;
    const px = new Uint8Array(memory.buffer, inicio, bytes);
    return {
      px,
      convertir(n: number) {
        rgb(inicio, inicio + bytes, w, n);
        return new Uint8Array(memory.buffer, inicio + bytes, (w * 3 + 1) * n);
      },
    };
  } catch {
    return null;
  } // Sin SIMD se conserva el conversor de TypeScript.
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
function trozoPng(tipo: string, datos: Uint8Array) {
  const t = new Uint8Array(datos.length + 12),
    v = new DataView(t.buffer);
  v.setUint32(0, datos.length);
  t.set(
    Array.from(tipo, (c) => c.charCodeAt(0)),
    4,
  );
  t.set(datos, 8);
  let c = -1;
  for (let i = 4; i < datos.length + 8; i++) c = (c >>> 8) ^ CRC[(c ^ t[i]) & 255];
  v.setUint32(datos.length + 8, ~c);
  return t;
}

// Se dibuja y se comprime por franjas: entera, una imagen de 40 megapíxeles no cabe en la memoria de muchos celulares.
export async function crearPng(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  pintar: (desde: number, filas: number) => void,
) {
  if (!window.CompressionStream)
    throw Error('Este navegador no crea la imagen. Actualízalo o usa Chrome.');
  const FILAS = 256,
    simd = await prepararSimd(w, FILAS),
    px = simd?.px ?? new Uint8Array(w * FILAS * 4),
    cabeza = new Uint8Array(13),
    v = new DataView(cabeza.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  cabeza.set([8, 2], 8); // 8 bits por canal, RGB.
  const partes = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), trozoPng('IHDR', cabeza)];
  const zlib = new CompressionStream('deflate'),
    entrada = zlib.writable.getWriter(),
    lector = zlib.readable.getReader();
  const comprimido = (async () => {
    for (let r; !(r = await lector.read()).done;) partes.push(trozoPng('IDAT', r.value));
  })();
  const marco = gl.createFramebuffer(),
    memoriaGpu = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, marco);
  gl.bindRenderbuffer(gl.RENDERBUFFER, memoriaGpu);
  try {
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, FILAS);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, memoriaGpu);
    for (let y = 0; y < h; y += FILAS) {
      const n = Math.min(FILAS, h - y);
      pintar(y, n);
      gl.readPixels(0, 0, w, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (gl.getError() || gl.isContextLost())
        throw Error('Este dispositivo no admite esa resolución. Elige una menor.');
      // WebGL entrega primero la fila de abajo. Cada fila del PNG empieza con un 0: sin filtro.
      const filas = simd?.convertir(n) ?? new Uint8Array((w * 3 + 1) * n);
      if (!simd)
        for (let f = n - 1, k = 0; f >= 0; f--) {
          k++;
          for (let i = f * w * 4, fin = i + w * 4; i < fin; i += 4) {
            filas[k++] = px[i];
            filas[k++] = px[i + 1];
            filas[k++] = px[i + 2];
          }
        }
      await entrada.write(filas);
      await respiro();
    }
    await entrada.close();
    await comprimido;
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(marco);
    gl.deleteRenderbuffer(memoriaGpu);
  }
  partes.push(trozoPng('IEND', new Uint8Array(0)));
  return new Blob(partes, { type: 'image/png' });
}
