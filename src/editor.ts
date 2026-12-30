// Punto de entrada: crea los módulos, los une y atiende los controles de la página.
import { resolucionFluida } from './exportar/codec';
import { medir } from './exportar/medidas';
import { crearAjustes, esAjuste } from './interfaz/ajustes';
import { $, decir, numero } from './interfaz/controles';
import { crearDibujo } from './interfaz/dibujo';
import { crearExportacion } from './interfaz/exportacion';
import { crearPanel } from './interfaz/panel';
import { crearVista } from './interfaz/vista';
import { ejemplo } from './medios/ejemplo';
import { abrirMedio, type Medio } from './medios/medio';
import { recordar, recuperar } from './medios/memoria';
import { EFECTOS } from './motor/efectos';
import { plataforma } from './plataforma';

for (const grupo of ['Cine', 'Ambiente'] as const) {
  const apartado = Object.assign(document.createElement('optgroup'), { label: grupo });
  apartado.append(
    ...EFECTOS.filter((e) => e.grupo === grupo).map((e) => new Option(e.nombre, String(e.id))),
  );
  $('lluvia').prepend(apartado);
}
$('lluvia').selectedIndex = 0;
const ajustes = crearAjustes();
ajustes.recuperar();
if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('lluvia').value = '0';

const gl = $('lienzo').getContext('webgl2', {
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
});
if (gl) iniciar(gl);
else decir('Este navegador no tiene WebGL 2. Actualízalo o usa Chrome.');

function iniciar(gl: WebGL2RenderingContext) {
  let limiteVideo = 0;
  const dibujo = crearDibujo(gl),
    vista = crearVista(dibujo);
  const medidas = () => {
    const { ancho, alto } = dibujo.medio ?? { ancho: 3, alto: 4 };
    return medir({
      ancho,
      alto,
      columnas: numero('columnas'),
      resolucion: numero('resolucion'),
      limiteVideo,
      maximo: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    });
  };
  const panel = crearPanel(() => ({ esVideo: !!dibujo.medio?.video, medidas: medidas(), limiteVideo })),
    exportacion = crearExportacion(dibujo, vista, panel, medidas);

  function refrescar() {
    panel.refrescar();
    vista.refrescar();
  }
  function mostrar(medio: Medio) {
    dibujo.cambiarMedio(medio);
    vista.acercar(false);
    refrescar();
  }
  async function abrir(archivo: File | undefined, nuevo = true) {
    if (!archivo || panel.ocupado) return;
    decir('Abriendo…');
    try {
      mostrar(await abrirMedio(archivo));
      if (nuevo) recordar(archivo);
      return true;
    } catch {
      decir('No se pudo abrir ese archivo. Prueba con JPG, PNG, WebP o MP4.');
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
    if (!(previo && (await abrir(previo, false)))) mostrar(ejemplo());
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

  empezar();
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
    if (['juego', 'propios'].includes(e.target.id)) dibujo.cargarLetras();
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
    dibujo.cargarLetras();
    refrescar();
  });
  $('archivo').addEventListener('change', () => {
    const entrada = $('archivo');
    abrir(entrada.files?.[0]);
    entrada.value = '';
  });
  $('g-imagen').addEventListener('click', exportacion.guardarImagen);
  $('g-video').addEventListener('click', exportacion.guardarVideo);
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
    abrir(e.dataTransfer?.files[0]);
  });
  addEventListener('paste', (e) => abrir(e.clipboardData?.files[0]));
  $('lienzo').addEventListener('webglcontextlost', (e) => e.preventDefault());
  $('lienzo').addEventListener('webglcontextrestored', () => {
    dibujo.rehacer();
    refrescar();
  });
}
