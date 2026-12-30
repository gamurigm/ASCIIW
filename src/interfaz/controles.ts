interface Controles {
  lienzo: HTMLCanvasElement;
  panel: HTMLFormElement;
  avance: HTMLProgressElement;
  archivo: HTMLInputElement;
  pintar: HTMLButtonElement;
  ampliar: HTMLButtonElement;
  deshacer: HTMLButtonElement;
  limpiar: HTMLButtonElement;
  espejo: HTMLInputElement;
  audio: HTMLInputElement;
  lluvia: HTMLSelectElement;
  'g-video': HTMLButtonElement;
}

/** Elemento de la página por su id. Falla si no existe. */
export function $<K extends keyof Controles>(id: K): Controles[K];
export function $(id: string): HTMLElement;
export function $(id: string) {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error('Falta el elemento ' + id);
  return elemento;
}

export function campo(id: string) {
  const e = $(id);
  if (e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLOutputElement)
    return e;
  throw new Error('Control inválido: ' + id);
}
export const numero = (id: string) => Number(campo(id).value);

/** Mensaje para la persona, que también leen los lectores de pantalla. */
export const decir = (texto: string) => {
  $('estado').textContent = texto;
};
