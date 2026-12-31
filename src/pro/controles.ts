import { FPS } from '../exportar/codec';
import { pose, type Clip, type Pose } from './proyecto';

export function controles(
  panel: HTMLElement,
  c: Clip,
  local: number,
  duracion: number,
  editar: (accion: () => void) => void,
  accion: (id: string) => void,
) {
  panel.replaceChildren();
  const nodo = <K extends keyof HTMLElementTagNameMap>(tag: K, texto = '') => {
    const e = document.createElement(tag);
    e.textContent = texto;
    panel.append(e);
    return e;
  };
  function boton(id: string, nombre: string) {
    const b = nodo('button', nombre);
    b.id = 'p-' + id;
    b.onclick = () => accion(id);
    return b;
  }
  function numero(
    nombre: string,
    valor: number,
    min: number,
    max: number,
    poner: (n: number) => void,
    step = 0.01,
  ) {
    const l = nodo('label', nombre),
      e = document.createElement('input');
    Object.assign(e, {
      type: 'number',
      min,
      max,
      step: step === 1 ? 1 : 'any',
      value: +valor.toFixed(4),
    });
    e.onchange = () => {
      if (!Number.isFinite(e.valueAsNumber)) {
        e.value = String(valor);
        return;
      }
      const v = Math.min(max, Math.max(min, e.valueAsNumber));
      editar(() => poner(step === 1 ? Math.round(v) : v));
    };
    l.append(e);
    return e;
  }
  function lista(nombre: string, opciones: string[], valor: string, poner: (s: string) => void) {
    const l = nodo('label', nombre),
      e = document.createElement('select');
    for (const s of opciones) e.add(new Option(s, s));
    e.value = valor;
    e.onchange = () => editar(() => poner(e.value));
    l.append(e);
    return e;
  }
  const audio = c.pista === 'Audio',
    texto = c.pista === 'Texto';
  nodo('h3', c.pista + ' · ' + (c.archivo?.name ?? 'Subtítulo'));
  boton('dividir', 'Dividir aquí').disabled = local <= 0 || local >= c.cuadros;
  boton('borrar', 'Eliminar clip');
  if (c.pista === 'Video') {
    boton('izq', '← Mover antes');
    boton('der', 'Mover después →');
  } else numero('Posición (s)', c.inicio / FPS, 0, 86400, (n) => (c.inicio = Math.round(n * FPS)));
  const largo = () => Math.max(1, Math.round(((duracion - c.desde) * FPS) / c.velocidad));
  function ajustar(n: number) {
    c.cuadros = Math.min(largo(), Math.max(1, Math.round(n)));
    c.claves = c.claves.filter((k) => k.i < c.cuadros);
  }
  if (Number.isFinite(duracion)) {
    numero('Desde el original (s)', c.desde, 0, Math.max(0, duracion - c.velocidad / FPS), (n) => {
      c.desde = n;
      ajustar(c.cuadros);
    });
    lista(
      'Velocidad',
      ['0.25', '0.5', '0.75', '1', '1.25', '1.5', '2', '3', '4'],
      String(c.velocidad),
      (s) => {
        const razon = c.velocidad / +s;
        c.velocidad = +s;
        c.claves = c.claves.map((k) => ({ ...k, i: Math.round(k.i * razon) }));
        ajustar(c.cuadros * razon);
      },
    );
  }
  numero('Duración (s)', c.cuadros / FPS, 1 / FPS, Math.min(86400, largo() / FPS), (n) =>
    ajustar(n * FPS),
  );
  if (!audio) {
    lista(
      'Transición de entrada',
      ['Corte', 'Fundido', 'Deslizar', 'Acercar'],
      c.transicion,
      (s) => (c.transicion = s),
    );
    if (texto) {
      const l = nodo('label', 'Texto o subtítulo');
      l.className = 'ancho';
      const e = document.createElement('textarea');
      e.value = c.texto;
      e.maxLength = 1000;
      e.onchange = () => editar(() => (c.texto = e.value));
      l.append(e);
      const color = document.createElement('input');
      color.type = 'color';
      color.value = c.color;
      color.onchange = () => editar(() => (c.color = color.value));
      nodo('label', 'Color').append(color);
    } else {
      const estilo = c.ajustes.estilo;
      lista(
        'Imagen',
        ['Original', 'ASCII'],
        c.ascii ? 'ASCII' : 'Original',
        (s) => (c.ascii = s === 'ASCII'),
      );
      if (c.ascii) {
        numero('Letras por fila', c.ajustes.columnas, 40, 840, (n) => (c.ajustes.columnas = n), 1);
        const efecto = document.getElementById('lluvia')!.cloneNode(true) as HTMLSelectElement;
        efecto.removeAttribute('id');
        efecto.value = String(estilo.efecto);
        efecto.onchange = () => editar(() => (estilo.efecto = +efecto.value));
        nodo('label', 'Efecto ASCII').append(efecto);
        numero(
          'Intensidad (%)',
          estilo.intensidad * 100,
          0,
          100,
          (n) => (estilo.intensidad = n / 100),
          1,
        );
      }
      for (const [id, titulo] of [
        ['brillo', 'Brillo'],
        ['contraste', 'Contraste'],
        ['viveza', 'Saturación'],
      ] as const)
        numero(titulo + ' (%)', estilo[id] * 100, 0, 250, (n) => (estilo[id] = n / 100), 1);
    }
    const i = Math.min(c.cuadros - 1, Math.max(0, local));
    const clave = c.claves.find((k) => k.i === i);
    const actual = pose(c, i);
    nodo('p', 'Transformación · cuadro ' + (i + 1));
    for (const [id, titulo] of [
      ['x', 'Centro X'],
      ['y', 'Centro Y'],
      ['escala', 'Escala'],
      ['opacidad', 'Opacidad'],
    ] as const) {
      numero(titulo + ' (%)', actual[id], id === 'escala' ? 1 : 0, id === 'escala' ? 400 : 100, (n) => {
        let destino: Pose = clave ?? c;
        if (!clave && c.claves.length) {
          const k = { ...actual, i };
          c.claves.push(k);
          c.claves.sort((a, b) => a.i - b.i);
          destino = k;
        }
        destino[id] = n;
      });
    }
    boton('clave', clave ? '◆ Quitar clave' : '◇ Fijar clave').disabled =
      local < 0 || local >= c.cuadros;
    if (c.claves.length) {
      const l = nodo('label', 'Ir a clave'),
        e = document.createElement('select');
      e.add(new Option('Elegir…', ''));
      for (const k of c.claves) e.add(new Option((k.i / FPS).toFixed(2) + ' s', String(k.i)));
      e.onchange = () => {
        if (e.value) accion('ir' + e.value);
      };
      l.append(e);
    }
  }
  if (Number.isFinite(duracion)) {
    nodo('p', 'Audio del clip');
    numero('Volumen (%)', c.volumen, 0, 100, (n) => (c.volumen = n), 1);
    boton('nivel', 'Igualar volumen de la pista ' + c.pista).className = 'ancho';
    numero('Fundido inicial (s)', c.entrada, 0, c.cuadros / FPS, (n) => (c.entrada = n));
    numero('Fundido final (s)', c.salida, 0, c.cuadros / FPS, (n) => (c.salida = n));
  }
}
