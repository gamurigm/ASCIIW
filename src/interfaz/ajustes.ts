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
];
export const esAjuste = (id: string) => CAMPOS.includes(id);

/** Recuerda los controles entre visitas. Toma como iniciales los valores que tienen al crearse. */
export function crearAjustes() {
  const leer = () => Object.fromEntries(CAMPOS.map((id) => [id, campo(id).value]));
  const inicial = leer();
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
        localStorage.setItem(CLAVE, JSON.stringify({ version: 2, ...leer() }));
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
