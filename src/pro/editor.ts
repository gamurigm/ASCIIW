import { FPS } from '../exportar/codec';
import type { Dibujo } from '../interfaz/dibujo';
import type { Vista } from '../interfaz/vista';
import { copiaLocal } from '../medios/memoria';
import { plataforma } from '../plataforma';
import { abrir, compositor, type Recurso } from './composicion';
import { controles } from './controles';
import { dividir, fin, nuevo, ordenar, pose, proyecto, type Clip, type Pista } from './proyecto';

const reloj = (i: number) =>
  Math.floor(i / FPS / 60) +
  ':' +
  String(Math.floor(i / FPS) % 60).padStart(2, '0') +
  '.' +
  String(i % FPS).padStart(2, '0');
export function crearPro(dibujo: Dibujo, vista: Vista) {
  const dialog = document.getElementById('pro') as HTMLDialogElement;
  const el = (id: string) => document.getElementById('p-' + id)!;
  const boton = (id: string) => el(id) as HTMLButtonElement;
  const archivo = el('archivo') as HTMLInputElement,
    cursor = el('cursor') as HTMLInputElement;
  const formato = el('formato') as HTMLSelectElement;
  const sonido = el('sonido') as HTMLInputElement;
  const canvas = el('lienzo') as HTMLCanvasElement;
  const scroll = el('scroll'),
    pistas = el('pistas'),
    aguja = el('aguja');
  const estado = (s: string) => (el('estado').textContent = s);
  const error = (e: unknown) => estado(e instanceof Error ? e.message : 'No se pudo abrir el archivo.');
  let clips: Clip[] = [],
    actual: Clip | undefined,
    i = 0,
    total = 0,
    zoom = 45,
    escala = 1;
  let iniciado = false,
    almacenamiento = true,
    ocupado = false,
    exportando = false,
    cancelado = false,
    antes = false;
  let animacion = 0,
    origen = 0,
    turno = 0;
  const recursos = new Map<Clip, Recurso>();
  let motor: ReturnType<typeof compositor>;
  const atras: Clip[][] = [],
    adelante: Clip[][] = [];
  function bloquear(si: boolean) {
    ocupado = si;
    for (const id of ['edicion', 'panel']) el(id).inert = si;
    boton('volver').disabled = si;
    boton('exportar').disabled = si ? !exportando : !total;
    boton('exportar').textContent = exportando ? 'Cancelar' : 'Exportar';
  }
  function guardar() {
    if (!almacenamiento) return;
    const mio = ++turno;
    el('guardado').textContent = 'Guardando…';
    void proyecto({
      clips: structuredClone(clips),
      resolucion: formato.value,
      sonido: sonido.checked,
    }).then(
      () => {
        if (mio === turno) el('guardado').textContent = 'Guardado local';
      },
      () => {
        if (mio === turno) el('guardado').textContent = 'Sin guardar · revisa el espacio';
      },
    );
  }
  function historial() {
    atras.push(structuredClone(clips));
    if (atras.length > 20) atras.shift();
    adelante.length = 0;
  }
  function pausa() {
    cancelAnimationFrame(animacion);
    animacion = 0;
    for (const { player } of recursos.values()) player?.pause();
    boton('play').textContent = '▶';
    boton('play').ariaLabel = 'Reproducir';
  }
  function pintar() {
    if (!dialog.open || ocupado || !motor) return;
    try {
      motor.pintar(clips, i, antes);
    } catch (e) {
      pausa();
      error(e);
    }
  }
  function situar(seguir = true) {
    i = Math.min(Math.max(0, total - 1), Math.max(0, i));
    cursor.value = String(i);
    cursor.style.setProperty('--nivel', (100 * i) / Math.max(1, total - 1) + '%');
    el('tiempo').textContent = reloj(i) + ' / ' + reloj(total);
    const x = i * escala;
    aguja.style.left = x + 'px';
    if (seguir && (x < scroll.scrollLeft || x > scroll.scrollLeft + scroll.clientWidth - 10))
      scroll.scrollLeft = x - scroll.clientWidth / 3;
    motor.sincronizar(i, !!animacion, sonido.checked);
    pintar();
  }
  function tick(ahora: number) {
    i = Math.floor(((ahora - origen) * FPS) / 1000);
    if (i >= total) {
      i = total - 1;
      pausa();
      inspeccionar();
    } else animacion = requestAnimationFrame(tick);
    situar();
  }
  function linea() {
    pistas.replaceChildren(aguja);
    escala = Math.min(zoom / FPS, 8000000 / Math.max(1, total));
    pistas.style.width = Math.max(scroll.clientWidth, total * escala + 12) + 'px';
    pistas.style.setProperty('--seg', Math.max(1, escala * FPS) + 'px');
    let fila = 0;
    for (const tipo of ['Video', 'Capa', 'Texto', 'Audio']) {
      const finales: number[] = [];
      for (const c of clips.filter((c) => c.pista === tipo)) {
        let nivel = finales.findIndex((n) => n <= c.inicio);
        if (nivel < 0) nivel = finales.length;
        finales[nivel] = fin(c);
        const b = document.createElement('button');
        b.dataset.pista = tipo;
        b.setAttribute('aria-pressed', String(actual === c));
        b.style.left = c.inicio * escala + 'px';
        b.style.top = (nivel + fila) * 42 + 'px';
        b.style.width = Math.max(2, c.cuadros * escala) + 'px';
        b.style.paddingInline = c.cuadros * escala < 12 ? '0' : '3px';
        const mini = recursos.get(c)?.mini;
        if (mini) {
          const img = new Image();
          img.src = mini;
          img.alt = '';
          b.append(img);
        }
        b.title =
          tipo + ' · ' + (c.archivo?.name ?? c.texto) + ' · ' + (c.cuadros / FPS).toFixed(2) + ' s';
        b.append(b.title);
        b.onclick = (e) => {
          pausa();
          actual = c;
          const delta = e.detail ? Math.floor((e.clientX - b.getBoundingClientRect().left) / escala) : 0;
          i = c.inicio + Math.min(c.cuadros - 1, Math.max(0, delta));
          actualizar();
        };
        pistas.append(b);
      }
      fila += finales.length;
    }
    pistas.style.height = Math.max(1, fila) * 42 + 'px';
  }
  function inspeccionar() {
    const panel = el('controles');
    if (!actual) {
      panel.textContent = 'Añade clips en orden. Las capas, el texto y la música empiezan en el cursor.';
      return;
    }
    controles(
      panel,
      actual,
      i - actual.inicio,
      recursos.get(actual)?.player?.duration ?? Infinity,
      editar,
      accion,
    );
  }
  function actualizar() {
    total = ordenar(clips);
    cursor.max = String(Math.max(0, total - 1));
    el('vacio').hidden = !!total;
    boton('play').disabled = boton('exportar').disabled = !total;
    boton('atras').disabled = !atras.length;
    boton('rehacer').disabled = !adelante.length;
    boton('actual').disabled = !dibujo.medio?.archivo;
    const [w, h] = motor.medidas(clips, +formato.value);
    const factor = Math.min(1, 1080 / Math.max(w, h));
    canvas.width = Math.round(w * factor);
    canvas.height = Math.round(h * factor);
    estado(w + ' × ' + h + ' · ' + FPS + ' fps');
    linea();
    situar();
    inspeccionar();
  }
  function editar(accion: () => void) {
    pausa();
    historial();
    accion();
    actualizar();
    guardar();
  }
  async function preparar(c: Clip) {
    const r = await abrir(c, () => {
      if (!animacion) pintar();
    });
    recursos.set(c, r);
    return r;
  }
  async function agregar(pista: Pista, f?: File) {
    if (ocupado || (!f && pista !== 'Texto')) return;
    pausa();
    bloquear(true);
    estado('Importando…');
    try {
      const c = nuevo(pista, dibujo.ajustes, i, f && (await copiaLocal(f)));
      const r = await preparar(c);
      if (r.player) c.cuadros = Math.max(1, Math.round(r.player.duration * FPS));
      else if (pista !== 'Video' && total) c.cuadros = Math.min(c.cuadros, total - i);
      historial();
      clips.push(c);
      actual = c;
      ordenar(clips);
      i = c.inicio;
      bloquear(false);
      actualizar();
      guardar();
      scroll.scrollTop = pistas.querySelector<HTMLElement>('[aria-pressed=true]')?.offsetTop ?? 0;
      el('panel').scrollTop = 0;
    } catch (e) {
      error(e);
    } finally {
      bloquear(false);
    }
  }
  async function cargar(lista: Clip[]) {
    const nuevos = new Map<Clip, Recurso>();
    try {
      for (const c of lista)
        nuevos.set(
          c,
          await abrir(c, () => {
            if (!animacion) pintar();
          }),
        );
    } catch (e) {
      nuevos.forEach((r) => r.cerrar());
      throw e;
    }
    recursos.forEach((r) => r.cerrar());
    recursos.clear();
    nuevos.forEach((r, c) => recursos.set(c, r));
    clips = lista;
    actual = clips.find((c) => i >= c.inicio && i < fin(c)) ?? clips[0];
  }
  async function recuperar(de: Clip[][], a: Clip[][]) {
    if (!de.length || ocupado) return;
    pausa();
    bloquear(true);
    try {
      const copia = clips;
      await cargar(de.at(-1)!);
      de.pop();
      a.push(copia);
      bloquear(false);
      actualizar();
      guardar();
    } catch (e) {
      error(e);
    } finally {
      bloquear(false);
    }
  }
  async function accion(id: string) {
    const c = actual;
    if (!c) return;
    const pos = clips.indexOf(c),
      local = i - c.inicio;
    if (id.startsWith('ir')) {
      pausa();
      i = c.inicio + Number(id.slice(2));
      situar();
      inspeccionar();
      return;
    }
    if (id === 'dividir') {
      if (local <= 0 || local >= c.cuadros) return;
      pausa();
      bloquear(true);
      try {
        const primera = structuredClone(c),
          segunda = dividir(primera, local);
        await preparar(segunda);
        bloquear(false);
        editar(() => {
          Object.assign(c, primera);
          clips.splice(pos + 1, 0, segunda);
          actual = segunda;
        });
      } catch (e) {
        error(e);
      } finally {
        bloquear(false);
      }
    } else if (id === 'nivel') {
      editar(() => {
        for (const clip of clips) if (clip.pista === c.pista) clip.volumen = c.volumen;
      });
    } else if (id === 'borrar') {
      editar(() => {
        recursos.get(c)?.cerrar();
        recursos.delete(c);
        clips.splice(pos, 1);
        actual = clips[pos] ?? clips.at(-1);
      });
    } else if (id === 'clave') {
      editar(() => {
        const k = c.claves.findIndex((k) => k.i === local);
        if (k >= 0) c.claves.splice(k, 1);
        else {
          c.claves.push({ ...pose(c, local), i: local });
          c.claves.sort((a, b) => a.i - b.i);
        }
      });
    } else {
      const base = clips.filter((k) => k.pista === 'Video');
      const otro = base[base.indexOf(c) + (id === 'izq' ? -1 : 1)];
      if (!otro) return;
      editar(() => {
        clips[clips.indexOf(otro)] = c;
        clips[pos] = otro;
        ordenar(clips);
        i = c.inicio;
      });
    }
  }

  boton('play').onclick = () => {
    if (animacion) {
      pausa();
      inspeccionar();
      return;
    }
    if (i >= total - 1) i = 0;
    origen = performance.now() - (i * 1000) / FPS;
    animacion = requestAnimationFrame(tick);
    situar();
    boton('play').textContent = 'Ⅱ';
    boton('play').ariaLabel = 'Pausar';
  };
  boton('antes').onclick = () => {
    antes = !antes;
    boton('antes').setAttribute('aria-pressed', String(antes));
    pintar();
  };
  boton('atras').onclick = () => recuperar(atras, adelante);
  boton('rehacer').onclick = () => recuperar(adelante, atras);
  cursor.oninput = () => {
    pausa();
    i = +cursor.value;
    situar();
  };
  cursor.onchange = inspeccionar;
  for (const [id, paso] of [
    ['previo', -1],
    ['siguiente', 1],
  ] as const) {
    boton(id).onclick = () => {
      pausa();
      i += paso;
      situar();
      inspeccionar();
    };
  }
  function ampliar(factor: number) {
    zoom = Math.min(1800, Math.max(3, zoom * factor));
    linea();
    situar();
  }
  boton('mas').onclick = () => ampliar(1.5);
  boton('menos').onclick = () => ampliar(1 / 1.5);
  let distancia = 0;
  const separar = (e: TouchEvent) =>
    Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  scroll.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) distancia = separar(e);
    },
    { passive: true },
  );
  scroll.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 2 || !distancia) return;
      if (e.cancelable) e.preventDefault();
      const d = separar(e);
      if (Math.abs(d - distancia) > 3) {
        ampliar(d / distancia);
        distancia = d;
      }
    },
    { passive: false },
  );
  sonido.onchange = formato.onchange = () => {
    pausa();
    actualizar();
    guardar();
  };
  let pista: Pista = 'Video';
  function elegir(tipo: Pista) {
    pausa();
    pista = tipo;
    archivo.accept = tipo === 'Audio' ? 'audio/*' : 'image/*,video/*';
    archivo.click();
  }
  boton('primero').onclick = boton('clip').onclick = () => elegir('Video');
  boton('capa').onclick = () => elegir('Capa');
  boton('audio').onclick = () => elegir('Audio');
  boton('texto').onclick = () => agregar('Texto');
  boton('actual').onclick = () => agregar('Video', dibujo.medio?.archivo);
  archivo.onchange = () => {
    void agregar(pista, archivo.files?.[0]);
    archivo.value = '';
  };
  boton('exportar').onclick = async () => {
    if (exportando) {
      cancelado = true;
      estado('Cancelando…');
      return;
    }
    if (ocupado || !total) return;
    if (!window.VideoEncoder) {
      estado('Este navegador no admite exportar MP4.');
      return;
    }
    pausa();
    cancelado = false;
    exportando = true;
    bloquear(true);
    estado('Preparando MP4…');
    let resultado = '';
    const pantalla = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      resultado = await motor.exportar(
        clips,
        total,
        +formato.value,
        sonido.checked,
        (n) => {
          const porcentaje = Math.floor(n * 100);
          estado('Exportando · ' + porcentaje + ' %');
          if (porcentaje !== ultimo) {
            plataforma().trabajo(porcentaje);
            ultimo = porcentaje;
          }
        },
        () => cancelado,
      );
    } catch (e) {
      resultado = e instanceof Error ? e.message : 'No se pudo exportar.';
    } finally {
      void pantalla?.release();
      exportando = false;
      bloquear(false);
      actualizar();
      estado(resultado);
      ultimo = -1;
    }
  };
  let ultimo = -1;
  document.getElementById('abrir-pro')!.onclick = async () => {
    if (ocupado || dialog.open) return;
    vista.pausar(true);
    dibujo.medio?.video?.pause();
    dialog.showModal();
    bloquear(true);
    estado('Abriendo montaje…');
    try {
      motor ??= compositor(canvas, recursos);
      if (!iniciado) {
        const previo = await proyecto().catch(() => {
          almacenamiento = false;
          el('guardado').textContent = 'Sin autoguardado · exporta antes de salir';
          return undefined;
        });
        if (previo) {
          await cargar(previo.clips);
          formato.value = previo.resolucion;
          sonido.checked = previo.sonido;
          el('guardado').textContent = 'Guardado local';
        }
        iniciado = true;
      }
      bloquear(false);
      actualizar();
    } catch (e) {
      error(e);
      boton('volver').disabled = false;
      ocupado = false;
    }
  };
  boton('volver').onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (ocupado) e.preventDefault();
  };
  dialog.onclose = () => {
    pausa();
    ocupado = false;
    vista.pausar(false);
    vista.refrescar();
    void dibujo.medio?.video?.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (dialog.open && document.hidden && !exportando) pausa();
  });
  return dialog;
}
