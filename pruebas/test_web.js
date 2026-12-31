// Uso: node pruebas/test_web.js [carpeta para capturas]. Necesita npm ci, Chrome, FFmpeg y FFprobe.
const {execFileSync: correr} = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const {chromium} = require('playwright');
const assert = require('assert');

// Fija ambos ejecutables al arrancar. Ni el proyecto ni las rutas relativas pueden sustituirlos.
function herramienta(nombre) {
  const archivo = process.platform === 'win32' ? nombre + '.exe' : nombre;
  const raiz = fs.realpathSync.native(path.join(__dirname, '..')) + path.sep;
  for (const carpeta of process.env.PATH.split(path.delimiter)) {
    if (!path.isAbsolute(carpeta)) continue;
    const ruta = path.join(carpeta, archivo);
    if (!fs.statSync(ruta, {throwIfNoEntry: false})?.isFile()) continue;
    const real = fs.realpathSync.native(ruta);
    if (real.startsWith(raiz)) continue;
    if (process.platform !== 'win32' && (fs.statSync(path.dirname(real)).mode & 0o002)) continue;
    return real;
  }
  throw new Error('No se encontró una instalación segura de ' + nombre);
}
const ffmpeg = herramienta('ffmpeg'), ffprobe = herramienta('ffprobe');

function comprobarDuracion(archivo, segundos) {
  const datos = correr(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'format=duration:frame=pts_time', '-of', 'json', archivo]);
  const {format, frames} = JSON.parse(datos);
  assert.equal(frames.length, segundos * 30);
  assert(Math.abs(Number(format.duration) - segundos) < 0.1, 'Duración incorrecta: ' + format.duration);
  frames.forEach(({pts_time}, i) => assert(Math.abs(Number(pts_time) - i / 30) < 1e-5, 'Tiempo incorrecto en el cuadro ' + i));
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asciiw-web-')), fotos = process.argv[2];
  const generar = ['-v', 'error', '-f', 'lavfi', '-i'];
  correr(ffmpeg, [...generar, 'testsrc2=s=200x300', '-frames:v', '1', path.join(dir, 'foto.png')]);
  correr(ffmpeg, [...generar, 'testsrc2=s=320x180:r=30', '-frames:v', '30', '-pix_fmt', 'yuv420p', path.join(dir, 'clip.mp4')]);
  correr(ffmpeg, [...generar, 'testsrc2=s=320x180:r=30:duration=12', '-pix_fmt', 'yuv420p', path.join(dir, 'clip-largo.mp4')]);
  correr(ffmpeg, [...generar, 'testsrc2=s=736x1307', '-frames:v', '1', path.join(dir, 'rara.png')]);
  fs.writeFileSync(path.join(dir, 'malo.jpg'), 'hola');
  const medir = f => correr(ffprobe, ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,width,height,nb_read_frames', '-of', 'csv=p=0', f]).toString().trim();
  const pixeles = (f, filtro, n) => { const d = correr(ffmpeg, ['-v', 'error', '-i', f, '-vf', filtro, '-f', 'rawvideo', '-'], {maxBuffer: 1 << 28}); assert.equal(d.length, n); return d; };
  // Correlación de brillo por zonas: baja mucho si una franja sale volteada o fuera de su sitio.
  const parecido = (a, b) => {
    const [x, y] = [a, b].map(f => { const d = [...pixeles(f, 'scale=60:90:flags=area,format=gray', 5400)], m = d.reduce((s, v) => s + v) / d.length; return d.map(v => v - m); });
    const suma = (u, v) => u.reduce((s, n, i) => s + n * v[i], 0);
    return suma(x, y) / Math.sqrt(suma(x, x) * suma(y, y));
  };
  const navegador = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  const errores = [];
  const url = 'file:///' + path.join(__dirname, '..', 'web', 'index.html').replaceAll('\\', '/');
  const p = await navegador.newPage({viewport: {width: 1280, height: 800}});
  p.setDefaultTimeout(60000); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
  await p.goto(url); await p.waitForTimeout(800);
  if (fotos) await p.screenshot({path: path.join(fotos, 'pc.png')});
  const poner = (id, valor) => p.$eval(id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }, valor);
  const bajar = async (boton, timeout = 110000) => {
    const [d] = await Promise.all([p.waitForEvent('download', {timeout}), p.click(boton)]);
    const f = path.join(dir, d.suggestedFilename());
    await d.saveAs(f);
    return f;
  };
  await p.setInputFiles('#archivo', path.join(dir, 'foto.png'));
  assert.equal(await p.inputValue('#columnas'), '528');
  await poner('#columnas', '840');
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('3360 × 5040, 840 letras por fila'));
  await poner('#columnas', '420');
  // En automático cada letra es la mayor que cabe en 4319 px de ancho, hasta 80 x 120.
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('4200 × 6300'));
  const grande = await bajar('#g-imagen');
  assert.equal(medir(grande), 'png,4200,6300,1');
  assert(parecido(grande, path.join(dir, 'foto.png')) > .8, 'La imagen guardada no se parece a la foto');
  const fila = pixeles(grande, 'crop=4200:15:0:3000,format=gray', 4200 * 15), columna = x => { let n = 0; for (let y = 0; y < 15; y++) n += fila[y * 4200 + x]; return n; };
  const tinta = [...Array(10)].map((_, i) => { let n = 0; for (let x = i; x < 4200; x += 10) n += columna(x); return n; });
  // El resplandor también llena los bordes de la celda, pero menos que el trazo. Desalineadas, todas las columnas darían casi lo mismo.
  assert(Math.min(tinta[0], tinta[9]) * 1.6 < Math.max(...tinta), 'Las letras no encajan en celdas exactas de 10 px: ' + tinta);
  await poner('#columnas', '40'); await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('3200 × 4800'));
  await poner('#columnas', '420'); await p.selectOption('#resolucion', '1440');
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('1440 × 2160'));
  assert.equal(medir(await bajar('#g-imagen')), 'png,1440,2160,1');
  // Un fallo al leer un bloque debe descartar la salida pendiente y desbloquear el editor.
  await p.evaluate(() => {
    window.Android = {
      trabajo() {}, abrir: () => true,
      cerrar(bien) { window.completo = bien; return bien; }
    };
    window.lectorOriginal = FileReader;
    window.FileReader = class extends FileReader {
      readAsDataURL() { this.dispatchEvent(new Event('error')); }
    };
  });
  await p.click('#g-imagen');
  await p.waitForFunction(() => window.completo === false && !document.querySelector('#g-imagen').disabled);
  assert.match(await p.innerText('#estado'), /No se pudo leer/);
  await p.evaluate(() => { window.FileReader = window.lectorOriginal; delete window.Android; });
  // Medidas múltiplos de 4: con otras, el codificador estira la imagen.
  await p.setInputFiles('#archivo', path.join(dir, 'rara.png'));
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('1440 × 2556'));
  await p.setInputFiles('#archivo', path.join(dir, 'foto.png'));
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('1440 × 2160'));
  await p.selectOption('#resolucion', '720'); await p.selectOption('#segundos', '5');
  assert.match(await p.innerText('#estado'), /Video: 720 × 1080, 180 letras por fila/);
  assert.equal(await p.inputValue('#columnas'), '420');
  await p.selectOption('#lluvia', '0');
  assert(await p.isHidden('#intensidad') && await p.isDisabled('#g-video'));
  const efectos = await p.$$eval('#lluvia option', l => l.map(o => o.value));
  assert.deepEqual(efectos.map(Number).sort((a, b) => a - b), [...new Array(15).keys()], 'Los ajustes guardados usan estos números');
  for (const efecto of efectos.filter(e => e !== '0')) {
    await p.selectOption('#lluvia', efecto);
    assert(await p.isVisible('#intensidad') && await p.isEnabled('#g-video'));
  }
  // El color medio del dibujo: cada paleta debe dar uno distinto, y sin viveza no queda color.
  // Sin movimiento el lienzo solo se puede leer en el cuadro en que se dibuja: por eso se pide uno.
  const media = () => p.evaluate(async () => {
    document.querySelector('#brillo').dispatchEvent(new Event('input', {bubbles: true})); await new Promise(requestAnimationFrame);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 30; g.drawImage(document.querySelector('#lienzo'), 0, 0, 30, 30);
    const d = g.getImageData(0, 0, 30, 30).data; return [0, 1, 2].map(k => d.reduce((s, v, i) => i % 4 === k ? s + v : s, 0) / 900); });
  await p.selectOption('#lluvia', '0');
  const vistas = new Map();
  for (const id of await p.$$eval('#color optgroup option', l => l.map(o => o.value))) {
    await p.selectOption('#color', id); vistas.set((await media()).map(Math.round).join(), 1);
  }
  assert.equal(vistas.size, 12, 'Hay paletas que se ven iguales');
  await p.selectOption('#color', '2'); await poner('#tinte', '#00ff00'); await poner('#tinte2', '#0000ff');
  const [r, v, a] = await media(); assert(r < 2 && v > 5 && a > 5, 'Dos colores mezcla otros: ' + [r, v, a]);
  await p.selectOption('#color', '0'); assert(await p.isHidden('#caja-tinte')); await poner('#viveza', '0');
  const gris = await media(); assert(Math.max(...gris) - Math.min(...gris) < 1.5, 'Sin viveza queda color: ' + gris); await poner('#viveza', '100');
  await p.selectOption('#lluvia', '7'); await p.selectOption('#color', '13');
  await poner('#intensidad', '65');
  assert.equal(await p.innerText('#v-intensidad'), '65 %');
  // Si el video se cancela o falla a medias, la página lo dice y queda lista para otro intento.
  const malogrado = async (enElCuadro5, mensaje) => {
    await p.evaluate(accion => {
      const encode = VideoEncoder.prototype.encode; let n = 0;
      VideoEncoder.prototype.encode = function(...a) {
        if (++n === 5) { VideoEncoder.prototype.encode = encode; if (accion === 'cancelar') document.querySelector('#g-video').click(); else this.close(); }
        return encode.apply(this, a);
      };
    }, enElCuadro5);
    await p.click('#g-video');
    await p.waitForFunction(m => document.querySelector('#estado').textContent === m && !document.querySelector('#g-imagen').disabled, mensaje);
    assert.equal(await p.innerText('#g-video'), 'Guardar video');
  };
  await malogrado('cancelar', 'Video cancelado.');
  await malogrado('cerrar', 'El dispositivo no pudo crear el video. Elige una resolución menor.');
  // El cuadro 75 tal como lo recibe el codificador, con el efecto que más le cuesta, para compararlo con el guardado.
  await p.selectOption('#lluvia', '13');
  await p.evaluate(() => {
    const encode = VideoEncoder.prototype.encode; let n = 0;
    VideoEncoder.prototype.encode = function(cuadro, ...a) {
      if (n++ === 75) {
        VideoEncoder.prototype.encode = encode;
        const c = document.createElement('canvas'); c.width = cuadro.displayWidth; c.height = cuadro.displayHeight;
        c.getContext('2d').drawImage(cuadro, 0, 0); window.cuadro75 = c.toDataURL();
      }
      return encode.call(this, cuadro, ...a);
    };
  });
  const bucle = await bajar('#g-video');
  assert.equal(medir(bucle).replace(/^\w+/, ''), ',720,1080,150');
  const original = path.join(dir, 'cuadro75.png');
  fs.writeFileSync(original, Buffer.from((await p.evaluate(() => window.cuadro75)).split(',')[1], 'base64'));
  const comparar = '[0:v]select=eq(n\\,75),setpts=0,format=yuv420p[a];[1:v]scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p,setpts=0[b];[a][b]psnr=stats_file=-';
  const nitidez = Number(correr(ffmpeg, ['-v', 'error', '-i', bucle, '-i', original, '-lavfi', comparar, '-f', 'null', '-']).toString().match(/psnr_y:([\d.]+)/)[1]);
  assert(nitidez > 42, `Al guardar el video se ensucian las letras: ${nitidez} dB`);
  // Todos los cuadros duran lo mismo y empiezan donde acaba el anterior. Con el índice al principio se ve sin descargarlo entero.
  const tiempos = correr(ffprobe, ['-v', 'error', '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', bucle]).toString().trim().split(/\s+/).map(l => l.split(',').map(Number));
  tiempos.forEach(([inicio, dura], i) => assert(Math.abs(inicio - i / 30) < 1e-5 && Math.abs(dura - 1 / 30) < 1e-5, `Cuadro ${i}: ${inicio}, ${dura}`));
  const mp4 = fs.readFileSync(bucle); assert(mp4.indexOf('moov') < mp4.indexOf('mdat'));
  await p.selectOption('#lluvia', '2');
  // En Windows sin GPU los 360 cuadros pueden tardar varios minutos.
  await p.setInputFiles('#archivo', path.join(dir, 'clip-largo.mp4'));
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('1280 × 720'));
  const largo = await bajar('#g-video', 360000);
  assert.equal(medir(largo).replace(/^\w+/, ''), ',1280,720,360');
  comprobarDuracion(largo, 12);
  await p.setInputFiles('#archivo', path.join(dir, 'clip.mp4'));
  await p.waitForFunction(() => document.querySelector('#estado').textContent.includes('1280 × 720'));
  await p.evaluate(() => {
    const proto = HTMLMediaElement.prototype;
    const tiempo = Object.getOwnPropertyDescriptor(proto, 'currentTime');
    window.saltos = 0;
    Object.defineProperty(proto, 'currentTime', {...tiempo, set(t) {
      window.saltos++;
      tiempo.set.call(this, t);
    }});
  });
  const clip = await bajar('#g-video');
  assert.equal(await p.evaluate(() => window.saltos), 0, 'El MP4 volvió a buscar cuadro por cuadro');
  assert.equal(medir(clip).replace(/^\w+/, ''), ',1280,720,30');
  // Sin sitio, el navegador da por bueno el Blob y solo falla al leerlo.
  await p.evaluate(() => { const leer = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = async () => { Blob.prototype.arrayBuffer = leer; throw new DOMException('', 'NotReadableError'); }; });
  await p.click('#g-video');
  await p.waitForFunction(() => document.querySelector('#estado').textContent.startsWith('El dispositivo no pudo') && !document.querySelector('#g-imagen').disabled, null, {timeout: 110000});
  await p.setInputFiles('#archivo', path.join(dir, 'malo.jpg'));
  await p.waitForFunction(() => document.querySelector('#estado').textContent.startsWith('No se pudo abrir'));
  await p.selectOption('#juego', '');
  assert(await p.isVisible('#propios'));
  await p.evaluate(() => { navigator.clipboard.writeText = async texto => { window.copia = texto; }; });
  const copiar = async caracteres => {
    await p.fill('#propios', caracteres);
    await p.click('#g-texto');
    return p.evaluate(() => window.copia);
  };
  const compuesto = await copiar('N\u0303Ñ👩‍💻');
  assert(compuesto.includes('Ñ') && compuesto.includes('👩‍💻'));
  assert.equal(compuesto.replace(/Ñ|👩‍💻|\s/gu, ''), '');
  assert.match(await copiar(''), /^[#\s]+$/);
  await p.fill('#propios', 'X<Ñ');
  // Al volver sigue el último archivo que sí se abrió, con sus ajustes. El dañado no lo reemplaza.
  const espera = medida => p.waitForFunction(m => document.querySelector('#estado').textContent.includes(m), medida);
  await p.waitForTimeout(500); await p.reload(); await espera('1280 × 720');
  assert.equal(await p.inputValue('#lluvia'), '2');
  assert.equal(await p.inputValue('#intensidad'), '65');
  assert.equal(await p.inputValue('#propios'), 'X<Ñ');
  assert.deepEqual([await p.inputValue('#color'), await p.inputValue('#tinte2')], ['13', '#0000ff']);
  // Si abrirlo cerró la página la vez anterior, se salta una vez para no quedar en un bucle.
  await p.evaluate(() => localStorage.setItem('asciiw-abriendo', '1')); await p.reload(); await espera('720 × 960');
  await p.reload(); await espera('1280 × 720');
  await p.click('#restaurar'); assert.equal(await p.inputValue('#columnas'), '528');
  // Las barras guardadas por la versión 1.1 pudieron moverse solas: vuelven a su valor una vez. Lo demás se conserva.
  const ajustes = () => p.evaluate(() => ['columnas', 'brillo', 'resolucion', 'lluvia', 'segundos'].map(i => document.getElementById(i).value).join());
  await p.evaluate(() => localStorage.setItem('asciiw', JSON.stringify({columnas: '68', brillo: '55', resolucion: '2160', lluvia: '0', segundos: '15'})));
  await p.reload(); assert.equal(await ajustes(), '528,120,0,0,15');
  await poner('#columnas', '100'); await p.reload(); assert.equal(await ajustes(), '100,120,0,0,15');
  // Bajar por el panel con el dedo sobre una barra no la mueve. Deslizarla de lado, sí.
  const movil = await navegador.newContext({viewport: {width: 384, height: 780}, isMobile: true, hasTouch: true}), q = await movil.newPage(), cdp = await movil.newCDPSession(q);
  await q.goto(url); await q.waitForTimeout(500);
  for (const [id, dx, dy] of [['columnas', 0, -9], ['brillo', 0, -9], ['columnas', 9, 0]]) {
    const antes = await q.inputValue('#' + id), [x, y] = await q.$eval('#' + id, e => { scrollBy(0, e.getBoundingClientRect().top - 640); const c = e.getBoundingClientRect(); return [c.left + c.width * .1, c.top + c.height / 2]; });
    const dedo = (type, i) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: x + dx * i, y: y + dy * i}]});
    const bajado = await q.evaluate(() => scrollY); await dedo('touchStart', 0);
    for (let i = 1; i < 13; i++) { await dedo('touchMove', i); await q.waitForTimeout(16); }
    await dedo('touchEnd'); await q.waitForTimeout(300);
    const despues = await q.inputValue('#' + id);
    if (dx) assert.notEqual(despues, antes, 'La barra no se mueve con el dedo');
    else { assert(await q.evaluate(() => scrollY) > bajado, 'El panel no bajó'); assert.equal(despues, antes, `Bajar por el panel cambió ${id}`); }
  }
  // Menú de efectos ordenado: Ninguno, y cada apartado en orden alfabético. En el celular ocupa todo el ancho.
  const menu = await q.$eval('#lluvia', m => [...m.children].map(e => e.label + ([...e.children].length ? ': ' + [...e.children].map(o => o.text) : '')));
  assert.deepEqual(menu.map(m => m.split(':')[0]), ['Ninguno', 'Cine', 'Ambiente']);
  for (const m of menu.slice(1)) { const n = m.split(': ')[1].split(','); assert.deepEqual(n, [...n].sort((a, b) => a.localeCompare(b, 'es'))); }
  assert(await q.$eval('#lluvia', e => e.offsetWidth > innerWidth * .9), 'El menú de efectos es angosto en el celular');
  await movil.close(); await p.click('#restaurar');
  await p.setViewportSize({width: 360, height: 740}); await p.waitForTimeout(500);
  // Con el zoom activo, un dedo que se sale del dibujo no debe dejar la vista en negro.
  const brillo = () => p.evaluate(() => new Promise(ok => requestAnimationFrame(() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 40;
    g.drawImage(document.querySelector('#lienzo'), 0, 0, 40, 40);
    ok(g.getImageData(0, 0, 40, 40).data.reduce((a, b, i) => i % 4 === 3 ? a : a + b, 0) / 4800);
  })));
  await p.click('#lupa');
  await p.evaluate(() => { const c = document.querySelector('#lienzo'), r = c.getBoundingClientRect();
    for (const [tipo, x] of [['pointerdown', r.left + r.width / 2], ['pointermove', r.left - r.width * 9]])
      c.dispatchEvent(new PointerEvent(tipo, {pointerType: 'touch', isPrimary: true, bubbles: true, clientX: x, clientY: r.top + r.height * .35})); });
  await p.waitForTimeout(200);
  assert(await brillo() > 5, 'La vista ampliada queda negra al salirse del dibujo');
  await p.click('#lupa');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 360));
  if (fotos) { await p.screenshot({path: path.join(fotos, 'movil.png'), fullPage: false}); await p.click('#lupa'); await p.waitForTimeout(300); await p.screenshot({path: path.join(fotos, 'lupa.png')});
    await p.evaluate(() => scrollTo(0, 1e5)); await p.waitForTimeout(300); await p.screenshot({path: path.join(fotos, 'movil2.png')}); fs.copyFileSync(clip, path.join(fotos, 'clip.mp4')); }
  // El montaje Pro conserva el corte y el audio tras recargar, sin tocar el archivo sencillo.
  correr(ffmpeg, [...generar, 'sine=frequency=440:duration=1', path.join(dir, 'tono.wav')]);
  await p.click('#abrir-pro');
  const agregar = async (boton, archivo) => {
    const [selector] = await Promise.all([p.waitForEvent('filechooser'), p.click(boton)]);
    await selector.setFiles(path.join(dir, archivo));
    await p.waitForFunction(() => !document.querySelector('#p-panel').inert);
  };
  await agregar('#p-clip', 'clip.mp4');
  await poner('#p-cursor', '15');
  await p.dispatchEvent('#p-cursor', 'change');
  await p.click('#p-dividir');
  await p.waitForSelector('[data-pista=Video]:nth-of-type(2)');
  await poner('#p-cursor', '0');
  await agregar('#p-audio', 'tono.wav');
  await p.waitForFunction(() => document.querySelector('#p-guardado').textContent === 'Guardado local');
  await p.reload();
  await p.click('#abrir-pro');
  await p.waitForSelector('[data-pista=Audio]');
  assert.equal(await p.locator('[data-pista=Video]').count(), 2);
  await p.selectOption('#p-formato', '720');
  const montaje = await bajar('#p-exportar');
  comprobarDuracion(montaje, 1);
  const sonido = correr(ffmpeg, ['-v','error','-i',montaje,'-map','0:a','-f','s16le','-']);
  assert(sonido.some(b => b !== 0), 'La mezcla quedó en silencio');
  await p.click('#p-volver');
  assert.deepEqual(errores, []);
  await navegador.close(); fs.rmSync(dir, {recursive: true}); console.log('Todo bien');
})().catch(e => { console.error(e); process.exit(1); });
