import { android } from './android';
import { claude } from './claude';
import { navegador } from './navegador';

/** La primera disponible. El navegador sirve siempre, por eso va al final. */
export const plataforma = () => [android, claude].find((p) => p.disponible()) ?? navegador;
