/**
 * Un efecto es un fragmento de GLSL que el sombreador inserta en una de sus fases, una vez por celda.
 *
 * Siempre puede leer: `c` (celda), `i` (su índice), `pos` (de 0 a 1), `q` (centrada y sin deformar),
 * `aspecto`, `a` (ángulo del bucle), `t`, `intensidad`, `tinta`, `unColor`, `conPaleta`, `muestra(celda)`,
 * `tono(x)` (color de la paleta, de 0 a 1),
 * `suave(pos)` (color entre celdas), `bruma(punto)` (ruido continuo de 0 a 1) y `azar(entero)`.
 * Para que el bucle cierre, `t = 0` y `t = 1` deben dar lo mismo: usa `a`, `t` por un entero, o vuelve al inicio.
 */
export interface Efecto {
  /** Se guarda en los ajustes de cada persona: no se cambia ni se reutiliza. El 0 es «Ninguno». */
  id: number;
  nombre: string;
  /** Apartado del menú. */
  grupo: 'Ambiente' | 'Cine';
  /**
   * - `muestreo`: cambia `rgb` antes de elegir la letra.
   * - `tinta`: cambia `s` (la letra) e `ink` (su color). También puede leer `luz`.
   * - `luz`: llena `color`, `brilloLocal` y `destello`. El sombreador los mezcla con el dibujo.
   */
  fase: 'muestreo' | 'tinta' | 'luz';
  glsl: string;
}
