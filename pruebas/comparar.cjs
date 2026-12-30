// Uso: node pruebas/comparar.cjs [versión]. Dice qué se ve distinto entre esa versión de git (sin indicarla, el último commit) y la carpeta web actual.
// Compara en esta misma máquina, porque cada sistema dibuja las letras a su manera. Necesita Chrome y FFmpeg.
const { execFileSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const raiz = path.join(__dirname, '..'), version = process.argv[2] ?? 'HEAD', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asciiw-comparar-'));
const git = (...a) => execFileSync('git', a, { cwd: raiz, maxBuffer: 1 << 28 });

/** Fija los controles y devuelve el lienzo tal como queda, en el instante indicado. */
const ver = (p, instante, valores) => p.evaluate(([instante, valores]) => new Promise((ok) => {
  window.instante = instante;
  for (const [id, valor] of Object.entries(valores)) {
    const e = document.getElementById(id);
    if (!e) continue; // Un control que la otra versión aún no tenía.
    e.value = valor;
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }
  requestAnimationFrame(() => ok(document.querySelector('#lienzo').toDataURL()));
}), [instante, valores]);

async function abrir(navegador, web) {
  const p = await navegador.newPage({ viewport: { width: 900, height: 640 } });
  // Con el reloj detenido, el mismo efecto da siempre el mismo dibujo.
  await p.addInitScript(() => {
    window.instante = 0;
    performance.now = () => window.instante;
    const pedir = requestAnimationFrame;
    window.requestAnimationFrame = (f) => pedir(() => f(window.instante));
  });
  await p.goto(pathToFileURL(path.join(web, 'index.html')).href);
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('Imagen:'));
  return p;
}

(async () => {
  for (const f of git('ls-tree', '-r', '--name-only', version, 'web').toString().trim().split('\n')) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), git('show', `${version}:${f}`));
  }
  const navegador = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const paginas = await Promise.all([path.join(dir, 'web'), path.join(raiz, 'web')].map((web) => abrir(navegador, web)));
  const distintas = [];
  let total = 0;
  const comparar = async (nombre, tomar) => {
    const [antes, ahora] = await Promise.all(paginas.map((p) => tomar(p)));
    total++;
    if (antes !== ahora) distintas.push(nombre);
  };
  // Solo lo que existe en las dos: lo nuevo no tiene con qué compararse.
  const opciones = async (menu) => {
    const [antes, ahora] = await Promise.all(paginas.map((p) => p.$$eval(menu + ' option', (l) => l.map((o) => [o.value, o.text]))));
    return ahora.filter(([id]) => antes.some(([otro]) => otro === id));
  };
  for (const [lluvia, nombre] of await opciones('#lluvia'))
    for (const instante of [900, 4300])
      await comparar(`${nombre}, segundo ${instante / 1000}`, (p) => ver(p, instante, { lluvia, columnas: 120, color: 0, segundos: 5 }));
  for (const [color, nombre] of await opciones('#color')) await comparar(`Color ${nombre}`, (p) => ver(p, 900, { lluvia: 1, color }));
  for (const [juego, nombre] of await opciones('#juego')) await comparar(`Caracteres ${nombre}`, (p) => ver(p, 900, { juego }));
  for (const [id, valor] of [['brillo', 80], ['contraste', 180], ['viveza', 200], ['intensidad', 95], ['columnas', 420]])
    await comparar(`${id} ${valor}`, (p) => ver(p, 900, { color: 0, [id]: valor }));

  // El video no se compara: con los mismos cuadros, el codificador da cada vez un archivo distinto.
  await comparar('Imagen guardada', async (p) => {
    await ver(p, 900, { resolucion: 1080, columnas: 120 });
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#g-imagen')]);
    return execFileSync('ffmpeg', ['-v', 'error', '-i', await d.path(), '-f', 'framemd5', '-']).toString();
  });

  await navegador.close();
  fs.rmSync(dir, { recursive: true });
  console.log(distintas.length ? `Se ven distintas ${distintas.length} de ${total}:\n- ${distintas.join('\n- ')}` : `Las ${total} se ven igual que en ${version}.`);
})().catch((e) => { console.error(e); process.exit(1); });
