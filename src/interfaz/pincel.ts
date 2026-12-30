import { cuadricula } from '../exportar/medidas';
import { ALTO_LETRA, ANCHO_LETRA } from '../motor/letras';

const alto = ALTO_LETRA / ANCHO_LETRA;

/** Una capa transparente por gesto, a la escala de las letras, nunca de la foto original. */
export function crearPintura() {
  const historial: (HTMLCanvasElement | undefined)[] = [];
  let capa: HTMLCanvasElement | undefined;

  function cambiar(nueva?: HTMLCanvasElement) {
    historial.push(capa);
    if (historial.length > 12) historial.shift();
    capa = nueva;
  }

  function empezar(
    ancho: number,
    altura: number,
    columnas: number,
    pincel: string,
    radio: number,
    espejo: boolean,
  ) {
    const nueva = document.createElement('canvas');
    [nueva.width, nueva.height] = cuadricula(ancho, altura, columnas);
    const g = nueva.getContext('2d')!;
    if (capa) g.drawImage(capa, 0, 0, nueva.width, nueva.height);
    cambiar(nueva);
    const r = Math.max(1.5, radio * columnas);
    const estrella = pincel === 'estrellas';
    const borrar = pincel === 'borrar';
    if (borrar) g.globalCompositeOperation = 'destination-out';
    let recorrido = 0;

    function marcar(x: number, y: number) {
      const tono = ((recorrido * 540) / columnas + 185) % 360;
      const color = pincel === 'prisma' ? `hsl(${tono} 100% 60%)` : '#40faff';
      if (!radio) {
        g.fillStyle = pincel === 'sombra' ? '#000' : estrella ? '#fff6c9' : color;
        g.fillRect(
          Math.min(columnas - 1, Math.floor(x)),
          Math.min(nueva.height - 1, Math.floor(y / alto)),
          1,
          1,
        );
        return;
      }
      g.save();
      g.scale(1, 1 / alto);
      g.translate(x, y);
      if (pincel === 'sombra' || borrar) g.fillStyle = '#000';
      else {
        const luz = g.createRadialGradient(0, 0, 0, 0, 0, r);
        luz.addColorStop(0, '#fff');
        luz.addColorStop(0.28, estrella ? '#fff6c9' : color);
        luz.addColorStop(0.58, estrella ? '#ffd91a' : pincel === 'prisma' ? color : '#9640ff');
        luz.addColorStop(1, 'transparent');
        g.fillStyle = luz;
      }
      g.beginPath();
      g.arc(0, 0, r, 0, 2 * Math.PI);
      g.fill();
      if (estrella) {
        g.fillStyle = '#fff6c9';
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.moveTo(-r * 0.18, 0);
          g.lineTo(0, -r * 1.65);
          g.lineTo(r * 0.18, 0);
          g.fill();
          g.rotate(Math.PI / 2);
        }
      }
      g.restore();
    }

    // Interpola los eventos del dedo para que los gestos rápidos no dejen huecos.
    let anterior: [number, number] | undefined;
    return (u: number, v: number) => {
      const x = u * columnas,
        y = v * nueva.height * alto;
      const [a, b] = anterior ?? [x, y];
      const distancia = Math.hypot(x - a, y - b);
      const paso = !radio ? 0.5 : estrella ? 2.6 * r : 0.3 * r;
      if (anterior && distancia < paso) return;
      const n = Math.max(1, Math.floor(distancia / paso));
      for (let i = 1; i <= n; i++) {
        const px = a + ((x - a) * i) / n,
          py = b + ((y - b) * i) / n;
        recorrido += distancia / n;
        marcar(px, py);
        if (espejo) marcar(radio ? columnas - px : Math.max(0, columnas - 1 - Math.floor(px)), py);
      }
      anterior = [x, y];
    };
  }

  return {
    empezar,
    recuperar(datos: ImageData) {
      capa = document.createElement('canvas');
      capa.width = datos.width;
      capa.height = datos.height;
      capa.getContext('2d')!.putImageData(datos, 0, 0);
    },
    get capa() {
      return capa;
    },
    get puedeDeshacer() {
      return historial.length > 0;
    },
    deshacer() {
      if (historial.length) capa = historial.pop();
    },
    limpiar() {
      cambiar();
    },
  };
}
