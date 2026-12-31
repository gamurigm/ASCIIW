// Punto de entrada: crea los módulos, los une y atiende los controles de la página.
import { resolucionFluida } from './exportar/codec';
import { medir } from './exportar/medidas';
import { crearAjustes, esAjuste } from './interfaz/ajustes';
import { $, decir } from './interfaz/controles';
import { crearDibujo } from './interfaz/dibujo';
import { crearExportacion } from './interfaz/exportacion';
import { llenarMenus } from './interfaz/menus';
import { crearPanel } from './interfaz/panel';
import { crearVista } from './interfaz/vista';
import { ejemplo } from './medios/ejemplo';
import { abrirMedio, type Medio } from './medios/medio';
import { recordar, recuperar } from './medios/memoria';
import { plataforma } from './plataforma';
import { crearPro } from './pro/editor';

// El ZIP, Android y el WebView de Windows ya llevan el editor completo.
// En un marco aislado el origen es 'null' y solo leer navigator.serviceWorker ya da error.
if (
  isSecureContext &&
  origin !== 'null' &&
  /^https?:$/.test(location.protocol) &&
  !window.Android &&
  location.hostname !== 'tauri.localhost'
) {
  document.head.append(
    Object.assign(document.createElement('link'), {
      rel: 'manifest',
      href: 'manifest.webmanifest',
    }),
  );
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .register('./sw.js')
      .catch(() => decir('No se pudo preparar el modo sin conexión.'));
  addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    const instalar = $('instalar');
    instalar.hidden = false;
    instalar.onclick = () => {
      instalar.hidden = true;
      void (evento as Event & { prompt(): Promise<void> }).prompt();
    };
  });
}

llenarMenus();
// Va antes de crear los ajustes: así es el valor inicial y no pisa el efecto que la persona haya elegido.
if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('lluvia').value = '0';
const ajustes = crearAjustes();
ajustes.recuperar();

const gl = $('lienzo').getContext('webgl2', {
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
});
if (gl) iniciar(gl);
else decir('Este navegador no tiene WebGL 2. Actualízalo o usa Chrome.');

function iniciar(gl: WebGL2RenderingContext) {
  let limiteVideo = 0;
  const dibujo = crearDibujo(gl, ajustes.leer()),
    vista = crearVista(dibujo);
  const medidas = () => {
    const { ancho, alto } = dibujo.medio ?? { ancho: 3, alto: 4 },
      { columnas, resolucion } = dibujo.ajustes;
    return medir({
      ancho,
      alto,
      columnas,
      resolucion,
      limiteVideo,
      maximo: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    });
  };
  const panel = crearPanel(() => ({ esVideo: !!dibujo.medio?.video, medidas: medidas(), limiteVideo })),
    exportacion = crearExportacion(dibujo, vista, panel, medidas);

  function refrescar() {
    dibujo.ajustar(ajustes.leer());
    panel.refrescar();
    vista.refrescar();
  }
  function mostrar(medio: Medio) {
    dibujo.cambiarMedio(medio);
    document.documentElement.style.setProperty('--alto-imagen', `${(100 * medio.alto) / medio.ancho}vw`);
    vista.acercar(false);
    refrescar();
  }
  let turno = 0;
  const pro = crearPro(dibujo, vista);
  const libre = () => !pro.open && !panel.ocupado && !$('panel').inert;
  async function abrir(archivo: File | undefined, nuevo = true, trazos?: ImageData) {
    if (!archivo || !libre()) return;
    const mio = ++turno;
    decir('Abriendo…');
    try {
      const medio = await abrirMedio(archivo);
      // Mientras cargaba se pudo abrir otro, o empezar a guardar o a pintar.
      if (mio !== turno || !libre()) {
        medio.cerrar();
        if (mio === turno) decir(`Al terminar, vuelve a abrir ${archivo.name}.`);
        return;
      }
      mostrar(medio);
      if (trazos) dibujo.pintura.recuperar(trazos);
      if (nuevo)
        void recordar(archivo).then((ok) => {
          if (!ok && mio === turno) decir('No se pudo guardar el proyecto en este dispositivo.');
        });
    } catch {
      if (mio === turno) decir('No se pudo abrir ese archivo. Prueba con JPG, PNG, WebP o MP4.');
    }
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
    if (dibujo.medio) return;
    if (previo?.archivo) await abrir(previo.archivo, false, previo.trazos);
    if (!dibujo.medio) {
      mostrar(ejemplo());
      if (previo?.trazos && !previo.archivo) dibujo.pintura.recuperar(previo.trazos);
    }
    vista.refrescar();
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

  void empezar();
  resolucionFluida().then(
    (r) => {
      if (!r) return;
      limiteVideo = r;
      refrescar();
    },
    () => {}, // Sin este dato no se avisa de nada.
  );

  const formulario = $('panel'),
    escena = $('escena');
  formulario.addEventListener('submit', (e) => e.preventDefault());
  formulario.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLElement) || !esAjuste(e.target.id)) return;
    refrescar();
    ajustes.guardar();
  });
  // En el celular, tocar una barra la mueve aunque solo se quiera bajar por el panel. Si el gesto era bajar, vuelve a su sitio.
  formulario.addEventListener('pointerdown', (e) => {
    if (e.target instanceof HTMLInputElement) e.target.dataset.previo = e.target.value;
  });
  formulario.addEventListener('pointercancel', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range' && e.target.dataset.previo) {
      e.target.value = e.target.dataset.previo;
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  $('restaurar').addEventListener('click', () => {
    ajustes.restaurar();
    refrescar();
  });
  $('archivo').addEventListener('change', () => {
    const entrada = $('archivo');
    void abrir(entrada.files?.[0]);
    entrada.value = '';
  });
  $('g-imagen').addEventListener('click', exportacion.guardarImagen);
  $('g-video').addEventListener('click', exportacion.guardarVideo);
  $('fondo').hidden = !window.Android?.fondo;
  $('fondo').addEventListener('click', () => {
    if (!window.Android?.fondo())
      decir('Guarda un video y comprueba que Android admita fondos animados.');
  });
  $('g-texto').addEventListener('click', () =>
    plataforma()
      .copiar(dibujo.texto())
      .then(
        () => decir('Texto copiado. Pégalo con una fuente monoespaciada.'),
        () => decir('El navegador no permitió copiar.'),
      ),
  );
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
    void abrir(e.dataTransfer?.files[0]);
  });
  addEventListener('paste', (e) => abrir(e.clipboardData?.files[0]));
  $('lienzo').addEventListener('webglcontextlost', (e) => e.preventDefault());
  $('lienzo').addEventListener('webglcontextrestored', () => {
    dibujo.rehacer();
    refrescar();
  });
}
