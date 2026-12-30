import { COMPLETA, type Zona } from '../motor/motor';
import { guardarTrazos } from '../medios/memoria';
import { $, decir, numero } from './controles';
import type { Dibujo } from './dibujo';

const AUMENTO = 6;
// Fuera del dibujo solo hay negro.
const dentro = (n: number) => Math.min(1, Math.max(0, n));

/** Vista previa en pantalla: el bucle de dibujo y la lupa. */
export function crearVista(dibujo: Dibujo) {
  const lienzo = $('lienzo'),
    escena = $('escena'),
    taller = $('taller'),
    panel = $('panel'),
    ampliar = $('ampliar'),
    lupa = $('lupa'),
    pinceles = $('pinceles');
  let zona = COMPLETA,
    pedido = 0,
    sucio = true,
    pausada = false;

  function cuadro(ahora: number) {
    pedido = 0;
    const { medio } = dibujo;
    if (pausada || !medio) return;
    if (sucio || medio.video) dibujo.muestrear();
    sucio = false;
    const animado = dibujo.ajustes.estilo.efecto !== 0 || !!medio.video;
    const dpr = Math.min(devicePixelRatio || 1, animado ? 2 : 3),
      escala = Math.min(escena.clientWidth / medio.ancho, escena.clientHeight / medio.alto);
    const cw = medio.ancho * escala,
      ch = medio.alto * escala;
    lienzo.style.width = cw + 'px';
    lienzo.style.height = ch + 'px';
    const w = Math.max(1, Math.round(cw * dpr)),
      h = Math.max(1, Math.round(ch * dpr));
    if (lienzo.width !== w) lienzo.width = w;
    if (lienzo.height !== h) lienzo.height = h;
    dibujo.pintar({ w, h, t: dibujo.fase(ahora), zona });
    // Sin movimiento no se vuelve a dibujar: así no gasta batería.
    if (animado) pedir();
  }
  function pedir() {
    pedido ||= requestAnimationFrame(cuadro);
  }

  function acercar(si: boolean, x = 0.5, y = 0.5, escala = AUMENTO) {
    zona = si ? [dentro(x), dentro(y), escala] : COMPLETA;
    lienzo.classList.toggle('cerca', si);
    lupa.setAttribute('aria-pressed', String(si));
    $('accion-lupa').textContent = si ? 'Ver completa' : 'Ver letras';
    pedir();
  }
  const cerca = () => zona[2] !== 1;
  const punto = (e: MouseEvent): [number, number] => {
    const r = lienzo.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  function refrescar() {
    sucio = true;
    $('pintar').disabled = ampliar.disabled = pausada || !dibujo.medio;
    $('deshacer').disabled = !dibujo.pintura.puedeDeshacer;
    $('limpiar').disabled = !dibujo.pintura.capa;
    pedir();
  }

  let trazo: ((x: number, y: number) => void) | undefined;
  function guardar() {
    const error = () => decir('No se guardaron los trazos. Exporta antes de salir.');
    void guardarTrazos(dibujo.medio?.fuente instanceof HTMLCanvasElement, dibujo.pintura.capa).then(
      (ok) => {
        if (!ok) error();
      },
      error,
    );
  }
  const brocha = () => pinceles.querySelector<HTMLInputElement>('input[name="brocha"]:checked')!;
  function pintar(si: boolean) {
    trazo = undefined;
    pinceles.hidden = !si;
    panel.inert = si || taller.classList.contains('ampliado');
    taller.classList.toggle('pintando', si);
    const foco = si ? brocha() : $('pintar');
    foco.focus({ preventScroll: true });
  }
  ampliar.addEventListener('click', () => {
    const grande = taller.classList.toggle('ampliado');
    panel.inert = grande;
    $('accion-ampliar').textContent = grande ? 'Volver' : 'Ampliar';
  });
  $('pintar').addEventListener('click', () => pintar(true));
  $('listo').addEventListener('click', () => pintar(false));
  $('deshacer').addEventListener('click', () => {
    trazo = undefined;
    dibujo.pintura.deshacer();
    guardar();
    refrescar();
  });
  $('limpiar').addEventListener('click', () => {
    trazo = undefined;
    dibujo.pintura.limpiar();
    guardar();
    refrescar();
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!pinceles.hidden) pintar(false);
    else if (taller.classList.contains('ampliado')) ampliar.click();
  });
  function marcar(e: PointerEvent) {
    if (!trazo || !lienzo.hasPointerCapture(e.pointerId)) return;
    const [x, y] = punto(e);
    // Misma transformación de la lupa que en el sombreador.
    const coord = (p: number, centro: number) => centro + (dentro(p) - centro) / zona[2];
    trazo(coord(x, zona[0]), coord(y, zona[1]));
    refrescar();
  }

  const dedos = new Map<number, [number, number]>();
  let gesto = false;
  function pinza() {
    const [a, b] = [...dedos.values()];
    return {
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
      distancia: Math.max(
        1,
        Math.hypot((a[0] - b[0]) * lienzo.clientWidth, (a[1] - b[1]) * lienzo.clientHeight),
      ),
    };
  }
  function ajustarPinza(e: PointerEvent) {
    const antes = pinza();
    dedos.set(e.pointerId, punto(e));
    const ahora = pinza();
    const zoom = Math.max(1, Math.min(16, (zona[2] * ahora.distancia) / antes.distancia));
    if (zoom === 1) return acercar(false);
    const centro = (i: 0 | 1, a: number, b: number) =>
      ((zona[i] + (a - zona[i]) / zona[2]) * zoom - b) / (zoom - 1);
    acercar(true, centro(0, antes.x, ahora.x), centro(1, antes.y, ahora.y), zoom);
  }
  lupa.addEventListener('click', () => acercar(!cerca()));
  lienzo.addEventListener('click', (e) => {
    if (pinceles.hidden && !gesto) acercar(!cerca(), ...punto(e));
  });
  let dedo: [number, number] | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && e.isTrusted) {
      if (dedos.size >= 2) return;
      gesto = dedos.size > 0;
      dedos.set(e.pointerId, punto(e));
      if (gesto && trazo) {
        trazo = undefined;
        dibujo.pintura.deshacer();
        refrescar();
      }
    } else gesto = false;
    if (!e.isPrimary || e.button !== 0) return;
    if (pinceles.hidden) {
      dedo = punto(e);
      return;
    }
    if (!dibujo.medio || pausada) return;
    lienzo.setPointerCapture(e.pointerId);
    const { ancho, alto } = dibujo.medio;
    trazo = dibujo.pintura.empezar(
      ancho,
      alto,
      dibujo.ajustes.columnas,
      brocha().value,
      numero('grosor') / (lienzo.getBoundingClientRect().width * zona[2]),
      $('espejo').checked,
    );
    marcar(e);
  });
  lienzo.addEventListener('lostpointercapture', (e) => {
    dedos.delete(e.pointerId);
    dedo = [...dedos.values()][0] ?? null;
    if (e.isPrimary && trazo) guardar();
    if (e.isPrimary) trazo = undefined;
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (dedos.size === 2 && dedos.has(e.pointerId)) return ajustarPinza(e);
    if (!e.isPrimary && !dedos.has(e.pointerId)) return;
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, punto(e));
    if (!pinceles.hidden) return marcar(e);
    if (!cerca()) return;
    const p = punto(e),
      z = zona as Zona;
    if (dedo && e.pointerType === 'touch') gesto = true;
    // El ratón señala la zona. El dedo arrastra la imagen, porque si la señalara la taparía.
    const coord = (i: 0 | 1) =>
      dentro(e.pointerType === 'mouse' || !dedo ? p[i] : z[i] - (p[i] - dedo[i]) / (z[2] - 1));
    zona = [coord(0), coord(1), z[2]];
    dedo = p;
    pedir();
  });
  new ResizeObserver(pedir).observe(escena);
  const tirador = $('tirador');
  let inicio = 0,
    alto = 0,
    movido = false;
  const altura = (n: number) =>
    document.documentElement.style.setProperty('--manual', Math.min(82, Math.max(28, n)) + 'svh');
  tirador.addEventListener('pointerdown', (e) => {
    inicio = e.clientY;
    alto = taller.clientHeight;
    movido = false;
    tirador.setPointerCapture(e.pointerId);
  });
  tirador.addEventListener('pointermove', (e) => {
    if (!tirador.hasPointerCapture(e.pointerId) || Math.abs(e.clientY - inicio) < 4) return;
    movido = true;
    altura((100 * (alto + e.clientY - inicio)) / innerHeight);
  });
  tirador.addEventListener('click', (e) => {
    if (!movido || !e.detail) altura(taller.clientHeight > innerHeight * 0.55 ? 36 : 76);
  });

  return {
    acercar,
    /** Vuelve a tomar los colores y dibuja. */
    refrescar,
    /** Mientras se exporta, el lienzo es del video. */
    pausar(si: boolean) {
      pausada = si;
      $('pintar').disabled = ampliar.disabled = si;
    },
  };
}
export type Vista = ReturnType<typeof crearVista>;
