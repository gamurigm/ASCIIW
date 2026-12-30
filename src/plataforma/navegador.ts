import type { Plataforma } from './plataforma';

export const navegador: Plataforma = {
  disponible: () => true,
  async guardar(archivo, blob) {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: archivo,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return `Guardado: ${archivo}`;
  },
  copiar: (texto) => navigator.clipboard.writeText(texto),
  trabajo() {},
  avisos() {},
  espera: 'Deja esta página abierta.',
};
