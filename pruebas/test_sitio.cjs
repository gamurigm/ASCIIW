// La página servida por HTTP, como en la web: abrir, recordar y actualizarse. Cada caso va aparte, y varios a la vez si el equipo puede. Necesita Chrome.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const raiz = path.join(__dirname, '..');
const leer = (archivo) => fs.readFileSync(path.join(raiz, archivo));
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' };
// Una imagen cuadrada y otra que no lo es: por la medida se sabe cuál quedó.
const cuadrada = { name: 'cuadrada.png', mimeType: 'image/png', buffer: leer('web/icono-192.png') };
const lenta = { name: 'lenta.png', mimeType: 'image/png', buffer: leer('docs/capturas/editor.png') };

/** Sirve web/. Lo que haya en `cambios` tiene prioridad. Sin Cache-Control, como `npm run pwa`: el navegador decide qué guarda. */
async function servir(cambios = {}) {
  const servidor = http.createServer((pedido, respuesta) => {
    const ruta = new URL(pedido.url, 'http://x').pathname.replace(/^\/$/, '/index.html');
    try {
      const datos = cambios[ruta] ?? leer('web' + ruta);
      respuesta.writeHead(200, {
        'Content-Type': TIPOS[path.extname(ruta)] ?? 'application/octet-stream',
        'Last-Modified': new Date(Date.now() - 864e5).toUTCString(),
      });
      respuesta.end(datos);
    } catch {
      respuesta.writeHead(404).end();
    }
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  servidor.unref();
  return `http://127.0.0.1:${servidor.address().port}/`;
}

const espera = (p, texto) => p.waitForFunction((t) => document.querySelector('#estado').textContent.includes(t), texto);
const estado = (p) => p.innerText('#estado');
/** La foto lenta.png no termina de abrirse hasta llamar a soltar(). */
const retener = (p) =>
  p.addInitScript(() => {
    const abrir = createImageBitmap;
    window.createImageBitmap = async (archivo, ...resto) => {
      if (archivo.name === 'lenta.png') await new Promise((ok) => (window.soltar = ok));
      return abrir(archivo, ...resto);
    };
  });
const soltar = async (p) => {
  await p.waitForFunction(() => window.soltar);
  await p.evaluate(() => window.soltar());
  await p.waitForTimeout(400);
};
async function conCuadrada(contexto) {
  const p = await contexto.newPage();
  await retener(p);
  await p.goto(await servir());
  await espera(p, 'Imagen:');
  await p.selectOption('#resolucion', '720');
  await p.setInputFiles('#archivo', cuadrada);
  await espera(p, '720 × 720');
  return p;
}

const casos = {
  async 'Si se abren dos archivos queda el último, aunque el primero tarde más'(contexto) {
    const p = await conCuadrada(contexto);
    await p.setInputFiles('#archivo', lenta);
    await p.setInputFiles('#archivo', cuadrada);
    await espera(p, '720 × 720');
    await soltar(p);
    assert.match(await estado(p), /720 × 720/);
  },

  async 'Un archivo que llega tarde no cambia el video que se está guardando'(contexto) {
    const p = await conCuadrada(contexto);
    await p.setInputFiles('#archivo', lenta);
    await p.click('#g-video');
    await p.waitForFunction(() => document.querySelector('#avance').value > 0);
    await soltar(p);
    await p.click('#g-video');
    await espera(p, 'Video cancelado.');
    await p.selectOption('#resolucion', '1080');
    assert.match(await estado(p), /1080 × 1080/);
  },

  async 'Un archivo que llega tarde no borra lo que se está pintando'(contexto) {
    const p = await conCuadrada(contexto);
    await p.setInputFiles('#archivo', lenta);
    await p.click('#pintar');
    await p.click('#lienzo');
    await soltar(p);
    assert(await p.isEnabled('#deshacer'), 'Se perdió el trazo');
    assert.match(await estado(p), /vuelve a abrir lenta\.png/);
  },

  async 'El archivo de la visita anterior no reemplaza al que se abre mientras carga'(contexto) {
    const url = await servir(),
      antes = await contexto.newPage();
    await antes.goto(url);
    await espera(antes, 'Imagen:');
    await antes.selectOption('#resolucion', '720');
    await antes.setInputFiles('#archivo', lenta);
    await antes.evaluate(async () => {
      const pedir = (p) => new Promise((ok, mal) => ((p.onsuccess = () => ok(p.result)), (p.onerror = mal)));
      const base = await pedir(indexedDB.open('asciiw'));
      while ((await pedir(base.transaction('archivos').objectStore('archivos').get('ultimo')))?.name !== 'lenta.png')
        await new Promise((ok) => setTimeout(ok, 50));
      base.close();
    });
    const p = await contexto.newPage();
    await retener(p);
    await p.goto(url);
    await p.waitForFunction(() => window.soltar);
    await p.setInputFiles('#archivo', cuadrada);
    await espera(p, '720 × 720');
    await soltar(p);
    assert.match(await estado(p), /720 × 720/);
  },

  async 'El editor arranca en un marco aislado, donde no hay service worker'(contexto) {
    const p = await contexto.newPage(),
      errores = [];
    p.on('pageerror', (e) => errores.push(e.message));
    await p.goto((await servir({ '/marco.html': '<iframe sandbox="allow-scripts" src="/"></iframe>' })) + 'marco.html');
    await p.waitForTimeout(1500);
    assert.deepEqual(errores, []);
    assert.match(await p.frameLocator('iframe').locator('#estado').innerText(), /Imagen:/);
  },

  async 'Con menos movimiento se empieza sin efecto, pero se respeta el que se elija'() {
    const contexto = await navegador.newContext({ reducedMotion: 'reduce' }),
      p = await contexto.newPage();
    await p.goto(await servir());
    assert.equal(await p.inputValue('#lluvia'), '0');
    await p.selectOption('#lluvia', '2');
    await p.reload();
    assert.equal(await p.inputValue('#lluvia'), '2');
  },

  async 'La revisión de web/sw.js corresponde a los archivos del editor'() {
    const sw = leer('web/sw.js').toString(),
      recursos = sw.match(/recursos = \[([^\]]+)/)[1].match(/[^',\s]+/g),
      suma = createHash('sha256');
    // En Windows, git puede dejar los mismos archivos con otros saltos de línea.
    for (const r of recursos) suma.update(leer('web/' + r).toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
    const revision = `asciiw-editor-${suma.digest('hex').slice(0, 8)}`;
    assert(sw.includes(`'${revision}'`), `Cambió el editor: pon '${revision}' en web/sw.js o la web instalada no se actualizará`);
  },

  async 'Al subir la revisión se guardan los archivos nuevos, no los que el navegador ya tenía'(contexto) {
    const cambios = {},
      p = await contexto.newPage();
    await p.goto(await servir(cambios));
    await p.evaluate(() => navigator.serviceWorker.ready);
    cambios['/editor.js'] = '/*nuevo*/' + leer('web/editor.js');
    cambios['/sw.js'] = leer('web/sw.js').toString().replace(/asciiw-editor-\w+/, 'asciiw-editor-siguiente');
    const guardado = await p.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
      for (let n = 0; n < 200; n++) {
        const archivo = await caches.match('editor.js', { cacheName: 'asciiw-editor-siguiente' });
        if (archivo) return archivo.text();
        await new Promise((ok) => setTimeout(ok, 50));
      }
      return 'La revisión nueva no se instaló';
    });
    assert.equal(guardado.slice(0, 9), '/*nuevo*/', 'La revisión nueva guardó el editor viejo');
  },
};

let navegador;
(async () => {
  navegador = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  const cola = Object.entries(casos);
  let fallos = 0;
  const turno = async () => {
    for (let siguiente; (siguiente = cola.shift()); ) {
      const [nombre, caso] = siguiente,
        contexto = await navegador.newContext();
      contexto.setDefaultTimeout(60000);
      try {
        await caso(contexto);
        console.log('bien ', nombre);
      } catch (e) {
        fallos++;
        console.error('FALLA', nombre, '\n     ', e.message.trim().split('\n').slice(0, 4).join('\n      '));
      }
      await contexto.close();
    }
  };
  // Sin tarjeta gráfica cada página ocupa varios núcleos: en los equipos de GitHub van de una en una.
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(os.availableParallelism() / 4)) }, turno));
  await navegador.close();
  process.exit(fallos ? 1 : 0);
})();
