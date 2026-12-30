import { COMPLETA, type Zona } from '../motor/motor';
import { $ } from './controles';
import type { Dibujo } from './dibujo';

const AUMENTO = 6;
// Fuera del dibujo solo hay negro.
const dentro = (n: number) => Math.min(1, Math.max(0, n));

/** Vista previa en pantalla: el bucle de dibujo y la lupa. */
export function crearVista(dibujo: Dibujo) {
  const lienzo = $('lienzo'),
    escena = $('escena'),
    lupa = $('lupa');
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
    const dpr = Math.min(devicePixelRatio || 1, 2),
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
    if (dibujo.ajustes.estilo.efecto !== 0 || medio.video) pedir();
  }
  function pedir() {
    pedido ||= requestAnimationFrame(cuadro);
  }

  function acercar(si: boolean, x = 0.5, y = 0.5) {
    zona = si ? [dentro(x), dentro(y), AUMENTO] : COMPLETA;
    lienzo.classList.toggle('cerca', si);
    lupa.setAttribute('aria-pressed', String(si));
    lupa.textContent = si ? 'Ver completa' : 'Ver letras';
    pedir();
  }
  const cerca = () => zona[2] !== 1;
  const punto = (e: MouseEvent): [number, number] => {
    const r = lienzo.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  lupa.addEventListener('click', () => acercar(!cerca()));
  lienzo.addEventListener('click', (e) => acercar(!cerca(), ...punto(e)));
  let dedo: [number, number] | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) dedo = punto(e);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!cerca() || !e.isPrimary) return;
    const p = punto(e),
      z = zona as Zona;
    // El ratón señala la zona. El dedo arrastra la imagen, porque si la señalara la taparía.
    const coord = (i: 0 | 1) =>
      dentro(e.pointerType === 'mouse' || !dedo ? p[i] : z[i] - (p[i] - dedo[i]) / (z[2] - 1));
    zona = [coord(0), coord(1), z[2]];
    dedo = p;
    pedir();
  });
  new ResizeObserver(pedir).observe(escena);

  return {
    acercar,
    /** Vuelve a tomar los colores y dibuja. */
    refrescar() {
      sucio = true;
      pedir();
    },
    /** Mientras se exporta, el lienzo es del video. */
    pausar(si: boolean) {
      pausada = si;
    },
  };
}
export type Vista = ReturnType<typeof crearVista>;
