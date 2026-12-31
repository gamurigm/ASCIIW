import { FPS } from '../exportar/codec';
import type { Ajustes } from '../interfaz/ajustes';

export type Pista = 'Video' | 'Capa' | 'Texto' | 'Audio';
export interface Pose {
  x: number;
  y: number;
  escala: number;
  opacidad: number;
}
export interface Clip extends Pose {
  pista: Pista;
  archivo?: File;
  texto: string;
  color: string;
  inicio: number;
  cuadros: number;
  desde: number;
  velocidad: number;
  volumen: number;
  entrada: number;
  salida: number;
  transicion: string;
  solape: number;
  solapeFinal: number;
  claves: (Pose & { i: number })[];
  ascii: boolean;
  ajustes: Ajustes;
}
export function nuevo(pista: Pista, ajustes: Ajustes, inicio: number, archivo?: File): Clip {
  return {
    pista,
    archivo,
    texto: 'Subtítulo',
    color: '#ffffff',
    inicio,
    cuadros: FPS * ajustes.segundos,
    desde: 0,
    velocidad: 1,
    volumen: 100,
    entrada: 0,
    salida: 0,
    transicion: 'Corte',
    solape: 0,
    solapeFinal: 0,
    claves: [],
    x: 50,
    y: pista === 'Texto' ? 82 : 50,
    escala: pista === 'Capa' ? 45 : 100,
    opacidad: 100,
    ascii: pista === 'Video',
    ajustes: structuredClone(ajustes),
  };
}
export const fin = (c: Clip) => c.inicio + c.cuadros;
export function ordenar(clips: Clip[]) {
  let anterior: Clip | undefined,
    total = 0;
  for (const c of clips) {
    c.solape = c.solapeFinal = 0;
    if (c.pista === 'Video') {
      if (anterior && c.transicion !== 'Corte') {
        c.solape = Math.floor(Math.min(FPS / 2, anterior.cuadros / 2, c.cuadros / 2));
        anterior.solapeFinal = c.solape;
      }
      c.inicio = anterior ? fin(anterior) - c.solape : 0;
      anterior = c;
    }
    total = Math.max(total, fin(c));
  }
  return total;
}
export function pose(c: Clip, i: number): Pose {
  const { x, y, escala, opacidad } = c;
  const inicial = { x, y, escala, opacidad, i: 0 };
  const a = c.claves.filter((k) => k.i <= i).at(-1) ?? inicial;
  const b = c.claves.find((k) => k.i > i) ?? a;
  const t = (i - a.i) / (b.i - a.i || 1);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    escala: a.escala + (b.escala - a.escala) * t,
    opacidad: a.opacidad + (b.opacidad - a.opacidad) * t,
  };
}
export function dividir(c: Clip, i: number) {
  if (i <= 0 || i >= c.cuadros) throw new Error('Coloca el cursor dentro del clip.');
  const segunda: Clip = {
    ...c,
    ...pose(c, i),
    inicio: c.inicio + i,
    desde: c.desde + (i * c.velocidad) / FPS,
    cuadros: c.cuadros - i,
    transicion: 'Corte',
    entrada: 0,
    ajustes: structuredClone(c.ajustes),
    claves: c.claves.filter((k) => k.i >= i).map((k) => ({ ...k, i: k.i - i })),
  };
  const borde = pose(c, i - 1);
  c.claves = c.claves.filter((k) => k.i < i);
  if (segunda.claves.length && !c.claves.some((k) => k.i === i - 1))
    c.claves.push({ ...borde, i: i - 1 });
  c.cuadros = i;
  c.salida = 0;
  return segunda;
}
export function ganancia(c: Clip, seg: number) {
  const entrada = Math.max(c.entrada, c.solape / FPS),
    salida = Math.max(c.salida, c.solapeFinal / FPS);
  return (
    (c.volumen / 100) *
    Math.max(0, Math.min(1, entrada ? seg / entrada : 1, salida ? (c.cuadros / FPS - seg) / salida : 1))
  );
}

// Una sola transacción conserva el montaje anterior si el dispositivo se queda sin espacio.
interface Montaje {
  clips: Clip[];
  resolucion: string;
  sonido: boolean;
}
export function proyecto(datos?: Montaje) {
  return new Promise<Montaje | undefined>((ok, mal) => {
    const db = indexedDB.open('asciiw-pro');
    db.onupgradeneeded = () => db.result.createObjectStore('montajes');
    db.onerror = () => mal(db.error);
    db.onsuccess = () => {
      const tx = db.result.transaction('montajes', datos ? 'readwrite' : 'readonly');
      const s = tx.objectStore('montajes');
      const lectura = datos ? undefined : s.get('actual');
      if (datos) s.put(datos, 'actual');
      tx.oncomplete = () => ok(lectura?.result);
      tx.onabort = () => mal(tx.error);
      db.result.close();
    };
  });
}
