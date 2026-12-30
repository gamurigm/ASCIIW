import type { Efecto } from './efecto';
import { anamorfico } from './anamorfico';
import { arcoiris } from './arcoiris';
import { aurora } from './aurora';
import { camara } from './camara';
import { cineNegro } from './cine-negro';
import { descifrado } from './descifrado';
import { desintegracion } from './desintegracion';
import { eclipse } from './eclipse';
import { glitch } from './glitch';
import { hiperespacio } from './hiperespacio';
import { lluvia } from './lluvia';
import { luciernagas } from './luciernagas';
import { pulso } from './pulso';
import { tormenta } from './tormenta';

/** Registro de efectos, en el orden del menú. Añadir uno es crear su archivo y sumarlo aquí. */
export const EFECTOS: readonly Efecto[] = [
  lluvia,
  aurora,
  pulso,
  glitch,
  luciernagas,
  eclipse,
  tormenta,
  descifrado,
  desintegracion,
  cineNegro,
  anamorfico,
  hiperespacio,
  camara,
  arcoiris,
];
