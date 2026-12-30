export const ANCHO_LETRA = 80,
  ALTO_LETRA = 120;

/** Dibuja cada carácter una vez y los ordena por la tinta que ocupan, de oscuro a claro. */
export function rasterizar(alfabeto: string) {
  const texto = alfabeto.normalize('NFC');
  // Una celda por carácter visible, incluso si combina varios puntos de código.
  const caracteres = Intl.Segmenter
    ? Array.from(new Intl.Segmenter().segment(texto), (parte) => parte.segment)
    : Array.from(texto);
  const lista = [' ', ...new Set(caracteres.filter((c) => c.trim()))];
  if (lista.length === 1) lista.push('#');
  const c = document.createElement('canvas');
  c.width = ANCHO_LETRA;
  c.height = ALTO_LETRA;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const fuente = (n: number) =>
    `700 ${n}px "Cascadia Mono","Lucida Console",Menlo,"Roboto Mono",ui-monospace,monospace`;
  g.font = fuente(100);
  const tam = Math.min(
    ALTO_LETRA * 1.04,
    (ANCHO_LETRA * 100) / Math.max(...lista.map((l) => g.measureText(l).width)),
  );
  g.font = fuente(tam);
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  const hechas = lista
    .map((letra) => {
      g.clearRect(0, 0, ANCHO_LETRA, ALTO_LETRA);
      if ('░▒▓█'.includes(letra)) {
        g.globalAlpha = ('░▒▓█'.indexOf(letra) + 1) / 4;
        g.fillRect(2, 2, ANCHO_LETRA - 4, ALTO_LETRA - 4);
        g.globalAlpha = 1;
      } else g.fillText(letra, ANCHO_LETRA / 2, ALTO_LETRA * 0.5 + tam * 0.35);
      const px = g.getImageData(0, 0, ANCHO_LETRA, ALTO_LETRA).data,
        gris = new Uint8Array(ANCHO_LETRA * ALTO_LETRA);
      let peso = 0;
      for (let i = 0; i < gris.length; i++) peso += gris[i] = px[i * 4 + 3];
      return { letra, gris, peso };
    })
    .sort((a, b) => a.peso - b.peso);

  const datos = new Uint8Array(ANCHO_LETRA * ALTO_LETRA * hechas.length);
  hechas.forEach((h, i) => datos.set(h.gris, i * ANCHO_LETRA * ALTO_LETRA));
  return { letras: hechas.map((h) => h.letra), datos };
}
