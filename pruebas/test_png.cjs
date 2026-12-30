const assert = require('node:assert/strict');
const fs = require('node:fs');
const { memory, rgb } = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('src/exportar/png.wasm')))
  .exports;
const start = memory.grow(128) * 65536;
for (const w of [1, 4, 6, 7, 21, 4200]) {
  const h = 256;
  const px = new Uint8Array(memory.buffer, start, w * h * 4);
  for (let i = 0; i < px.length; i++) px[i] = (i * 31 + (i % 11)) % 256;
  const esperado = new Uint8Array((w * 3 + 1) * h);
  const js = () => {
    for (let f = h - 1, k = 0; f >= 0; f--) {
      const y = h - 1 - f;
      esperado[k++] = y ? 2 : 0;
      for (let i = f * w * 4, fin = i + w * 4; i < fin; i += 4) {
        for (let c = i; c < i + 3; c++) esperado[k++] = px[c] - (y ? px[c + w * 4] : 0);
      }
    }
  };
  const simd = () => rgb(start, start + px.length, w, h);
  js();
  simd();
  assert.deepEqual(new Uint8Array(memory.buffer, start + px.length, esperado.length), esperado);
  if (w === 4200)
    for (const fn of [js, simd]) {
      const t = performance.now();
      for (let i = 0; i < 50; i++) fn();
      console.log(fn.name, (performance.now() - t).toFixed(1), 'ms');
    }
}
