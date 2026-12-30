import { EFECTOS } from '../motor/efectos';
import { PALETAS } from '../motor/paletas';
import { $ } from './controles';

/** Apartado de un menú, en orden alfabético para encontrar rápido cada opción. */
function apartado(label: string, opciones: readonly { id: number; nombre: string }[]) {
  const g = Object.assign(document.createElement('optgroup'), { label });
  const orden = [...opciones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  g.append(...orden.map((o) => new Option(o.nombre, String(o.id))));
  return g;
}

/** Llena los menús con lo que ofrece el motor. Va antes de recuperar los ajustes. */
export function llenarMenus() {
  for (const grupo of ['Cine', 'Ambiente'])
    $('lluvia').append(
      apartado(
        grupo,
        EFECTOS.filter((e) => e.grupo === grupo),
      ),
    );
  $('lluvia').value = '1';
  $('color').append(apartado('Paletas', PALETAS));
}
