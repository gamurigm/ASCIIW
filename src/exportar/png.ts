import { crearConversor } from './pixeles';
import { respiro } from './respiro';

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
function trozoPng(tipo: string, datos: Uint8Array) {
  const t = new Uint8Array(datos.length + 12),
    v = new DataView(t.buffer);
  v.setUint32(0, datos.length);
  t.set(new TextEncoder().encode(tipo), 4);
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
    throw new Error('Este navegador no crea la imagen. Actualízalo o usa Chrome.');
  const FILAS = 256,
    conversor = await crearConversor(w, FILAS),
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
    let r = await lector.read();
    while (!r.done) {
      partes.push(trozoPng('IDAT', r.value));
      r = await lector.read();
    }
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
      gl.readPixels(0, 0, w, n, gl.RGBA, gl.UNSIGNED_BYTE, conversor.px);
      if (gl.getError() || gl.isContextLost())
        throw new Error('Este dispositivo no admite esa resolución. Elige una menor.');
      await entrada.write(conversor.convertir(n));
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
