import type { Estilo } from '../motor/motor';
import { PALETAS } from '../motor/paletas';
import { campo } from './controles';

const CLAVE = 'asciiw';
const CAMPOS = [
  'columnas',
  'juego',
  'propios',
  'color',
  'tinte',
  'tinte2',
  'viveza',
  'brillo',
  'contraste',
  'lluvia',
  'intensidad',
  'segundos',
  'resolucion',
  'calidad',
];
export const esAjuste = (id: string) => CAMPOS.includes(id);

/** Lo que eligió la persona, listo para usar. Fuera del panel, el editor trabaja con esto y no lee la página. */
export interface Ajustes {
  /** Letras por fila. */
  columnas: number;
  caracteres: string;
  /** Duración del bucle de una foto. */
  segundos: number;
  /** Lado corto en píxeles. 0 es automática. */
  resolucion: number;
  estilo: Estilo;
}

/** De los textos de los controles, por su id, a los ajustes. No toca la página. */
export function interpretar(textos: Record<string, string>): Ajustes {
  const color = Number(textos.color);
  return {
    columnas: Number(textos.columnas),
    caracteres: textos.juego || textos.propios,
    segundos: Number(textos.segundos),
    resolucion: Number(textos.resolucion),
    estilo: {
      efecto: Number(textos.lluvia),
      intensidad: Number(textos.intensidad) / 100,
      brillo: Number(textos.brillo) / 100,
      contraste: Number(textos.contraste) / 100,
      viveza: Number(textos.viveza) / 100,
      tinta: textos.tinte,
      unColor: color === 1 || color === 2,
      paleta: color === 2 ? [textos.tinte2, textos.tinte] : PALETAS.find((p) => p.id === color)?.colores,
    },
  };
}

/** Recuerda los controles entre visitas. Toma como iniciales los valores que tienen al crearse. */
export function crearAjustes() {
  const textos = () => Object.fromEntries(CAMPOS.map((id) => [id, campo(id).value]));
  const inicial = textos();
  function poner(valores: Record<string, string>) {
    for (const id of CAMPOS)
      if (typeof valores[id] === 'string') {
        const control = campo(id);
        control.value = valores[id];
        if (
          (!control.value && id !== 'juego') ||
          (control instanceof HTMLSelectElement && control.selectedIndex === -1)
        )
          control.value = inicial[id];
      }
  }
  return {
    leer: () => interpretar(textos()),
    recuperar() {
      try {
        const guardados = JSON.parse(localStorage.getItem(CLAVE) || '{}');
        // Hasta la versión 1.1 las barras se movían solas al bajar por el panel: esos valores no son de fiar.
        if (!guardados.version)
          for (const id of ['columnas', 'brillo', 'contraste', 'resolucion']) delete guardados[id];
        poner(guardados);
      } catch {
        /* Sin almacenamiento se usan los valores iniciales. */
      }
    },
    guardar() {
      try {
        localStorage.setItem(CLAVE, JSON.stringify({ version: 2, ...textos() }));
      } catch {
        /* Solo se pierde el recuerdo. */
      }
    },
    restaurar() {
      poner(inicial);
      try {
        localStorage.removeItem(CLAVE);
      } catch {
        /* Igual. */
      }
    },
  };
}
