/** Un degradado de sombra a luz. La GPU lo recorre según el brillo de cada celda. */
export interface Paleta {
  /** Se guarda en los ajustes de cada persona: no se cambia ni se reutiliza. Del 0 al 9 son modos de color. */
  id: number;
  nombre: string;
  /** Entre 2 y `TONOS` colores, de oscuro a claro. */
  colores: readonly string[];
}
export const TONOS = 4;

export const PALETAS: readonly Paleta[] = [
  { id: 10, nombre: 'Neón', colores: ['#3a0ca3', '#b5179e', '#ff2e88', '#4cf3ff'] },
  { id: 11, nombre: 'Cyberpunk', colores: ['#2a12a0', '#00a8c6', '#f72585', '#fcee0a'] },
  { id: 12, nombre: 'Vapor', colores: ['#3b2f8f', '#8a5cf6', '#ff8ad8', '#9bfff0'] },
  { id: 13, nombre: 'Atardecer', colores: ['#3d1a78', '#b0325f', '#ff7a3c', '#ffe08a'] },
  { id: 14, nombre: 'Fuego', colores: ['#6b0f00', '#d62300', '#ff8a00', '#fff3b0'] },
  { id: 15, nombre: 'Carmesí', colores: ['#4d0014', '#a4001f', '#ff2d4f', '#ffd6c9'] },
  { id: 16, nombre: 'Sakura', colores: ['#5a2150', '#c2477f', '#ff9ec4', '#fff0f5'] },
  { id: 17, nombre: 'Océano', colores: ['#03307c', '#0077b6', '#00c2d1', '#d8fff6'] },
  { id: 18, nombre: 'Hielo', colores: ['#27345c', '#5b7db1', '#a9d6ff', '#ffffff'] },
  { id: 19, nombre: 'Boreal', colores: ['#1b2f5c', '#1f7a6d', '#5dffa9', '#c9a7ff'] },
  { id: 20, nombre: 'Terminal', colores: ['#004d18', '#00a63c', '#3dff6e', '#e2ffe0'] },
  { id: 21, nombre: 'Tóxico', colores: ['#3a0f66', '#6a1fb0', '#8be000', '#f4ff61'] },
];
