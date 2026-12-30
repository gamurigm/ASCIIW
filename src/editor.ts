import type { VideoSample } from 'mediabunny';
import { crearMp4, FPS } from './mp4';
import { crearPng } from './png';
import { recuperar, recordar } from './memoria';
import { ejemplo } from './ejemplo';
import { crearMotor, ASPECTO_LETRA, type Vista } from './motor';
import { guardar } from './guardar';

type Foto = ImageBitmap | HTMLCanvasElement;
interface Controles {
  lienzo: HTMLCanvasElement;
  panel: HTMLFormElement;
  avance: HTMLProgressElement;
  archivo: HTMLInputElement;
  'g-video': HTMLButtonElement;
}
function $<K extends keyof Controles>(id: K): Controles[K];
function $(id: string): HTMLElement;
function $(id: string) {
  const elemento = document.getElementById(id);
  if (!elemento) throw Error('Falta el elemento ' + id);
  return elemento;
}
function campo(id: string) {
  const e = $(id);
  if (e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLOutputElement)
    return e;
  throw Error('Control inválido: ' + id);
}
const MAX_VIDEO = 60;
const lienzo = $('lienzo'),
  escena = $('escena');
const gl = lienzo.getContext('webgl2', {
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
})!;
const celdas = document.createElement('canvas'),
  mini = celdas.getContext('2d', { alpha: false })!;
const CAMPOS = [
  'columnas',
  'juego',
  'propios',
  'color',
  'tinte',
  'brillo',
  'contraste',
  'lluvia',
  'intensidad',
  'segundos',
  'resolucion',
];

let archivoVideo: File | undefined;
let motor: ReturnType<typeof crearMotor>;
let limiteVideo = 0,
  letras = [' '],
  imagen: Foto | null = null,
  video: HTMLVideoElement | null = null,
  ancho = 3,
  alto = 4,
  nombre = 'ascii';
let nx = 1,
  ny = 1,
  vista: Vista = [0.5, 0.5, 1],
  ocupado = false,
  cancelado = false,
  pedido = 0,
  sucio = true;

const decir = (texto: string) => {
  $('estado').textContent = texto;
};
const numero = (id: string) => Number(campo(id).value);

// El MP4 necesita espacio para los trazos y el submuestreo de color 4:2:0.
function columnasVideo(w: number) {
  return Math.min(numero('columnas'), Math.max(1, Math.floor(w / 9)));
}

function cuadricula(n = numero('columnas')) {
  return [n, Math.max(1, Math.round(((n * alto) / ancho) * ASPECTO_LETRA))];
}

// Un punto por letra: es todo lo que necesita la GPU, aunque la foto tenga 12 megapíxeles.
function subirFuente(columnas?: number, muestra?: VideoSample) {
  [nx, ny] = cuadricula(columnas);
  if (celdas.width !== nx || celdas.height !== ny) {
    celdas.width = nx;
    celdas.height = ny;
  }
  mini.fillStyle = '#000';
  mini.fillRect(0, 0, nx, ny);
  mini.imageSmoothingQuality = 'high';
  const fuente = video || imagen;
  if (!fuente) throw Error('Abre una imagen o un video.');
  if (muestra) muestra.draw(mini, 0, 0, nx, ny);
  else mini.drawImage(fuente, 0, 0, nx, ny);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, celdas);
}

function prepararLetras() {
  letras = motor.cargarLetras(campo('juego').value || campo('propios').value);
}
function pintar(w: number, h: number, t: number, v: Vista, desde = 0, n = h) {
  motor.pintar({
    w,
    h,
    t,
    v,
    nx,
    ny,
    desde,
    n,
    total: letras.length,
    tinte: campo('tinte').value,
    brillo: numero('brillo'),
    contraste: numero('contraste'),
    efecto: numero('lluvia'),
    intensidad: numero('intensidad') / 100,
    color: numero('color'),
  });
}
function dibujar(w: number, h: number, t: number, v: Vista) {
  if (lienzo.width !== w || lienzo.height !== h) {
    lienzo.width = w;
    lienzo.height = h;
  }
  pintar(w, h, t, v);
}
function fase(ahora: number) {
  const ms = (video ? 10 : numero('segundos')) * 1000;
  return (ahora % ms) / ms;
}
function cuadro(ahora: number) {
  pedido = 0;
  if (ocupado || !(video || imagen)) return;
  const animado = numero('lluvia') !== 0;
  if (sucio || video) subirFuente();
  sucio = false;
  const dpr = Math.min(devicePixelRatio || 1, 2),
    escala = Math.min(escena.clientWidth / ancho, escena.clientHeight / alto);
  const cw = ancho * escala,
    ch = alto * escala;
  lienzo.style.width = cw + 'px';
  lienzo.style.height = ch + 'px';
  dibujar(Math.max(1, Math.round(cw * dpr)), Math.max(1, Math.round(ch * dpr)), fase(ahora), vista);
  // Sin movimiento no se vuelve a dibujar: así no gasta batería.
  if (animado || video) pedir();
}
function pedir() {
  pedido ||= requestAnimationFrame(cuadro);
}

// En automático el video usa la mayor resolución que el dispositivo reproduce fluida, y la imagen la que piden sus letras.
function salida(deVideo = false) {
  const elegida = numero('resolucion'),
    r = elegida || (deVideo ? limiteVideo || 1440 : 2160);
  const e = Math.min((r * 16) / 9 / Math.max(ancho, alto), r / Math.min(ancho, alto));
  if (!elegida && !deVideo) {
    // Letras de 10 x 15 px, justo la cuarta parte de su textura, o mayores si así la imagen llega a 4K.
    const [x, y] = cuadricula(),
      ideal = Math.max(10, 2 * Math.ceil((ancho * e) / x / 2));
    // Desde 4320 px de ancho, Android la reduce a 1/4 saltando píxeles y se ve con grano en una pantalla de 1080.
    // 50 megapíxeles es lo que hace la cámara de un celular.
    const tope = Math.min(
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) / x,
      4319 / x,
      Math.sqrt(5e7 / (x * y * 1.5)),
    );
    const letra = Math.max(2, 2 * Math.floor(Math.min(ideal, tope) / 2));
    return [x * letra, y * letra * 1.5];
  }
  // Con otros tamaños el codificador estira la imagen un par de píxeles y desenfoca las letras.
  return [ancho, alto].map((n) => Math.max(4, 4 * Math.round((n * e) / 4)));
}

function refrescar() {
  campo('v-columnas').value = campo('columnas').value;
  campo('v-brillo').value = campo('brillo').value + ' %';
  campo('v-contraste').value = campo('contraste').value + ' %';
  campo('v-intensidad').value = campo('intensidad').value + ' %';
  $('caja-intensidad').hidden = numero('lluvia') === 0;
  $('caja-propios').hidden = campo('juego').value !== '';
  $('caja-tinte').hidden = campo('color').value === '0';
  $('caja-segundos').hidden = !!video || campo('lluvia').value === '0';
  $('g-video').disabled = !ocupado && !video && campo('lluvia').value === '0';
  if (!ocupado) {
    const linea = (que: string, [w, h]: number[], cols: number) =>
        `${que}: ${w} × ${h}, ${cols} letras por fila.`,
      tam = salida(true);
    decir(
      linea('Imagen', salida(), numero('columnas')) +
        ($('g-video').disabled
          ? ''
          : ' ' +
            linea('Video', tam, columnasVideo(tam[0])) +
            (limiteVideo && numero('resolucion') > limiteVideo
              ? ` Este dispositivo solo reproduce fluido hasta ${limiteVideo}p.`
              : '')),
    );
  }
  sucio = true;
  pedir();
}

// Por encima de este tamaño el dispositivo no usa su chip de video: crea lento y reproduce a tirones.
async function medirVideo() {
  for (const r of [2160, 1440, 1080]) {
    const d = await navigator.mediaCapabilities.decodingInfo({
      type: 'file',
      video: {
        contentType: 'video/mp4; codecs="avc1.640033"',
        width: (r * 16) / 9,
        height: r,
        bitrate: 3e7,
        framerate: FPS,
      },
    });
    if (d.powerEfficient) {
      limiteVideo = r;
      return refrescar();
    }
  }
}

function mostrar(fuente: Foto | HTMLVideoElement, w: number, h: number, titulo: string) {
  if (video) {
    video.pause();
    URL.revokeObjectURL(video.src);
  }
  if (imagen instanceof ImageBitmap) imagen.close();
  const esVideo = fuente instanceof HTMLVideoElement;
  archivoVideo = undefined;
  video = esVideo ? fuente : null;
  imagen = esVideo ? null : fuente;
  ancho = w;
  alto = h;
  nombre = titulo;
  acercar(false);
  refrescar();
}

async function empezar() {
  let previo;
  try {
    // Si la vez anterior la página se cerró sola al abrir el archivo, esta vez no se insiste.
    if (localStorage.getItem('asciiw-abriendo')) localStorage.removeItem('asciiw-abriendo');
    else {
      localStorage.setItem('asciiw-abriendo', '1');
      previo = await Promise.race([recuperar(), new Promise<void>((r) => setTimeout(r, 2000))]);
    }
  } catch {
    /* Sin almacenamiento no hay nada que recuperar. */
  }
  if (imagen || video) return;
  if (!(previo && (await abrir(previo, false)))) {
    const c = ejemplo();
    mostrar(c, c.width, c.height, 'torii');
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      try {
        localStorage.removeItem('asciiw-abriendo');
      } catch {
        /* Igual. */
      }
    }),
  );
}

async function abrir(archivo: File | undefined, nuevo = true) {
  if (!archivo || ocupado) return;
  decir('Abriendo…');
  const titulo = archivo.name.replace(/\.[^.]*$/, '') || 'ascii';
  try {
    if (archivo.type.startsWith('video/')) {
      const v = Object.assign(document.createElement('video'), {
        muted: true,
        loop: true,
        playsInline: true,
        src: URL.createObjectURL(archivo),
      });
      try {
        await new Promise<void>((ok, mal) => {
          v.onloadeddata = () => ok();
          v.onerror = mal;
          v.load();
        });
        if (!v.videoWidth) throw Error('sin imagen');
      } catch (error) {
        URL.revokeObjectURL(v.src);
        throw error;
      }
      mostrar(v, v.videoWidth, v.videoHeight, titulo);
      archivoVideo = archivo;
      v.play().catch(() => {});
    } else {
      const b = await createImageBitmap(archivo);
      mostrar(b, b.width, b.height, titulo);
    }
    if (nuevo) recordar(archivo);
    return true;
  } catch {
    decir('No se pudo abrir ese archivo. Prueba con JPG, PNG, WebP o MP4.');
  }
}

function bloquear(si: boolean, conVideo = false) {
  ocupado = si;
  window.Android?.trabajo(si ? 0 : -1); // La app sigue trabajando aunque se salga de ella.
  for (const e of $('panel').elements)
    if (
      e instanceof HTMLButtonElement ||
      e instanceof HTMLInputElement ||
      e instanceof HTMLSelectElement
    )
      e.disabled = si && !(conVideo && e.id === 'g-video');
  $('g-video').textContent = si && conVideo ? 'Cancelar' : 'Guardar video';
  $('avance').hidden = !(si && conVideo);
  $('avance').value = 0;
}

function terminar() {
  const mensaje = $('estado').textContent;
  bloquear(false);
  refrescar();
  decir(mensaje);
}
async function guardarImagen() {
  bloquear(true);
  decir('Creando imagen…');
  try {
    subirFuente();
    const [w, h] = salida(),
      momento = fase(performance.now());
    const png = await crearPng(gl, w, h, (y, n) => pintar(w, h, momento, [0.5, 0.5, 1], y, n));
    decir(await guardar(nombre, png, 'png'));
  } catch (e) {
    decir(e instanceof Error ? e.message : String(e));
  } finally {
    terminar();
  }
}

async function guardarVideo() {
  if (ocupado) {
    cancelado = true;
    return;
  }
  if (!window.VideoEncoder)
    return decir('Este navegador no crea videos. Usa Chrome, Edge o Safari actualizados.');
  cancelado = false;
  bloquear(true, true);
  decir(
    window.Android
      ? 'Creando video. Puedes salir de la app: seguirá trabajando.'
      : 'Creando video. Deja esta página abierta.',
  );
  window.Android?.avisos();

  const pantalla = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const [w, h] = salida(true);
    let duracion = numero('segundos');
    if (video) {
      if (!Number.isFinite(video.duration))
        throw Error('Ese video no indica su duración. Conviértelo a MP4 primero.');
      video.pause();
      // shortcut: 60 s como máximo porque el MP4 se arma en memoria, cambiar a escritura por partes si hace falta más.
      duracion = Math.min(video.duration, MAX_VIDEO);
    }
    const columnas = columnasVideo(w);
    let segundo = 0;
    const mp4 = await crearMp4({
      w,
      h,
      duracion,
      lienzo,
      video,
      archivoVideo,
      cancelado: () => cancelado,
      dibujar(fase, actualizar, muestra) {
        if (actualizar) subirFuente(columnas, muestra);
        dibujar(w, h, fase, [0.5, 0.5, 1]);
        if (gl.isContextLost() || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
          throw Error('Este dispositivo no admite esa resolución. Elige una menor.');
      },
      avance(fraccion) {
        $('avance').value = fraccion;
        if (Math.floor(fraccion * duracion) > segundo || fraccion === 1) {
          segundo = Math.floor(fraccion * duracion);
          window.Android?.trabajo(Math.round(100 * fraccion));
        }
      },
    });
    decir(await guardar(nombre, mp4, 'mp4'));
    if (video && video.duration > MAX_VIDEO) decir(`Se guardaron los primeros ${MAX_VIDEO} segundos.`);
  } catch (e) {
    decir(e instanceof Error ? e.message : String(e));
  } finally {
    pantalla?.release();
    terminar();
    video?.play().catch(() => {});
  }
}

function comoTexto() {
  subirFuente();
  const px = mini.getImageData(0, 0, nx, ny).data,
    b = numero('brillo') / 100,
    k = numero('contraste') / 100;
  const nivel = (v: number) => Math.min(1, Math.max(0, ((v / 255 - 0.5) * k + 0.5) * b));
  let texto = '';
  for (let i = 0; i < nx * ny; i++) {
    const luz = 0.299 * nivel(px[i * 4]) + 0.587 * nivel(px[i * 4 + 1]) + 0.114 * nivel(px[i * 4 + 2]);
    texto += letras[Math.min(letras.length - 1, Math.floor(luz * letras.length))];
    if ((i + 1) % nx === 0) texto += '\n';
  }
  return texto;
}

// Fuera del dibujo solo hay negro.
const dentro = (n: number) => Math.min(1, Math.max(0, n));

function acercar(si: boolean, x = 0.5, y = 0.5) {
  vista = si ? [dentro(x), dentro(y), 6] : [0.5, 0.5, 1];
  lienzo.classList.toggle('cerca', si);
  $('lupa').setAttribute('aria-pressed', String(si));
  $('lupa').textContent = si ? 'Ver completa' : 'Ver letras';
  pedir();
}
const punto = (e: MouseEvent): [number, number] => {
  const r = lienzo.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
};

const inicial = Object.fromEntries(CAMPOS.map((id) => [id, campo(id).value]));
function poner(valores: Record<string, string>) {
  for (const id of CAMPOS)
    if (typeof valores[id] === 'string') {
      campo(id).value = valores[id];
      if (!campo(id).value && id !== 'juego') campo(id).value = inicial[id];
      const control = campo(id);
      if (control instanceof HTMLSelectElement && control.selectedIndex === -1)
        campo(id).value = inicial[id];
    }
}
try {
  const guardados = JSON.parse(localStorage.getItem('asciiw') || '{}');
  // Hasta la versión 1.1 las barras se movían solas al bajar por el panel: esos valores no son de fiar.
  if (!guardados.version)
    for (const id of ['columnas', 'brillo', 'contraste', 'resolucion']) delete guardados[id];
  poner(guardados);
} catch {
  /* Sin almacenamiento se usan los valores iniciales. */
}
if (matchMedia('(prefers-reduced-motion: reduce)').matches) campo('lluvia').value = '0';

if (!gl) decir('Este navegador no tiene WebGL 2. Actualízalo o usa Chrome.');
else {
  motor = crearMotor(gl);
  prepararLetras();
  empezar();
  medirVideo().catch(() => {}); // Sin este dato no se avisa de nada.
  $('panel').addEventListener('submit', (e) => e.preventDefault());
  $('panel').addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLElement) || !CAMPOS.includes(e.target.id)) return;
    if (['juego', 'propios'].includes(e.target.id)) prepararLetras();
    refrescar();
    try {
      localStorage.setItem(
        'asciiw',
        JSON.stringify(
          Object.fromEntries([['version', 2], ...CAMPOS.map((id) => [id, campo(id).value])]),
        ),
      );
    } catch {
      /* Solo se pierde el recuerdo. */
    }
  });
  // En el celular, tocar una barra la mueve aunque solo se quiera bajar por el panel. Si el gesto era bajar, vuelve a su sitio.
  $('panel').addEventListener('pointerdown', (e) => {
    if (e.target instanceof HTMLInputElement) e.target.dataset.previo = e.target.value;
  });
  $('panel').addEventListener('pointercancel', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range' && e.target.dataset.previo) {
      e.target.value = e.target.dataset.previo;
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  $('restaurar').addEventListener('click', () => {
    poner(inicial);
    prepararLetras();
    refrescar();
    try {
      localStorage.removeItem('asciiw');
    } catch {
      /* Igual. */
    }
  });
  $('archivo').addEventListener('change', () => {
    const input = $('archivo');
    abrir(input.files?.[0]);
    input.value = '';
  });
  $('g-imagen').addEventListener('click', guardarImagen);
  $('g-video').addEventListener('click', guardarVideo);
  $('g-texto').addEventListener('click', () =>
    (window.Android
      ? Promise.resolve(window.Android.copiar(comoTexto()))
      : navigator.clipboard.writeText(comoTexto())
    ).then(
      () => decir('Texto copiado. Pégalo con una fuente monoespaciada.'),
      () => decir('El navegador no permitió copiar.'),
    ),
  );
  $('lupa').addEventListener('click', () => acercar(vista[2] === 1));
  lienzo.addEventListener('click', (e) => acercar(vista[2] === 1, ...punto(e)));
  let dedo: [number, number] | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) dedo = punto(e);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (vista[2] === 1 || !e.isPrimary) return;
    const p = punto(e),
      z = vista[2];
    // El ratón señala la zona. El dedo arrastra la imagen, porque si la señalara la taparía.
    const coord = (i: number) =>
      dentro(e.pointerType === 'mouse' || !dedo ? p[i] : vista[i] - (p[i] - dedo[i]) / (z - 1));
    vista = [coord(0), coord(1), z];
    dedo = p;
    pedir();
  });
  addEventListener('dragover', (e) => {
    e.preventDefault();
    escena.classList.add('soltar');
  });
  addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) escena.classList.remove('soltar');
  });
  addEventListener('drop', (e) => {
    e.preventDefault();
    escena.classList.remove('soltar');
    abrir(e.dataTransfer?.files[0]);
  });
  addEventListener('paste', (e) => abrir(e.clipboardData?.files[0]));
  lienzo.addEventListener('webglcontextlost', (e) => e.preventDefault());
  lienzo.addEventListener('webglcontextrestored', () => {
    motor = crearMotor(gl);
    prepararLetras();
    refrescar();
  });
  const tamano = new ResizeObserver(pedir);
  tamano.observe(escena);
}
