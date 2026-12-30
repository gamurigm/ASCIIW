import type { Medio } from './medio';

/** Escena propia para que la página abra con algo vivo, sin usar imágenes de nadie. */
export function ejemplo(): Medio {
  const c = document.createElement('canvas'),
    W = (c.width = 900),
    H = (c.height = 1200),
    g = c.getContext('2d')!;
  const cielo = g.createLinearGradient(0, 0, 0, 850);
  cielo.addColorStop(0, '#0b1250');
  cielo.addColorStop(0.55, '#a11a6b');
  cielo.addColorStop(1, '#ff7a3c');
  g.fillStyle = cielo;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff1c4';
  g.beginPath();
  g.arc(450, 470, 215, 0, 7);
  g.fill();
  const forma = (color: string, ...p: [number, number][]) => {
    g.fillStyle = color;
    g.beginPath();
    p.forEach(([x, y]) => g.lineTo(x, y));
    g.fill();
  };
  forma(
    '#33205f',
    [0, 850],
    [0, 760],
    [330, 560],
    [400, 505],
    [500, 505],
    [570, 560],
    [900, 770],
    [900, 850],
  );
  forma(
    '#f4ecff',
    [330, 560],
    [400, 505],
    [500, 505],
    [570, 560],
    [525, 585],
    [490, 555],
    [450, 600],
    [410, 555],
    [375, 588],
  );
  g.fillStyle = '#140b3a';
  g.fillRect(0, 850, W, 350);
  for (let y = 862, i = 0; y < H; y += 17, i++) {
    const a = 210 - i * 6 + 45 * Math.sin(i * 1.9);
    g.fillStyle = i % 2 ? '#ffb45e' : '#ff5f57';
    g.fillRect(450 - a, y, a * 2, 6);
  }
  const rojo = '#f0202c';
  forma(rojo, [130, 400], [450, 425], [770, 400], [790, 455], [450, 478], [110, 455]);
  forma('#1b0b1e', [115, 385], [450, 412], [785, 385], [775, 405], [450, 430], [125, 405]);
  g.fillStyle = rojo;
  g.fillRect(190, 545, 520, 38);
  g.fillRect(425, 470, 50, 80);
  forma(rojo, [245, 465], [300, 465], [285, 1010], [215, 1010]);
  forma(rojo, [600, 465], [655, 465], [685, 1010], [615, 1010]);
  forma('#1b0b1e', [208, 960], [292, 960], [294, 1015], [204, 1015]);
  forma('#1b0b1e', [608, 960], [692, 960], [696, 1015], [606, 1015]);
  g.strokeStyle = '#2a0f22';
  g.lineCap = 'round';
  for (const [a, b, d, e, f, k, l] of [
    [900, 60, 700, 150, 480, 120, 22],
    [760, 118, 650, 210, 560, 270, 12],
    [0, 190, 120, 230, 230, 330, 16],
  ]) {
    g.lineWidth = l;
    g.beginPath();
    g.moveTo(a, b);
    g.quadraticCurveTo(d, e, f, k);
    g.stroke();
  }
  let n = 7;
  const r = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  for (const [x, y, dx, dy, cuantos] of [
    [690, 120, 230, 85, 90],
    [590, 240, 90, 50, 26],
    [110, 240, 140, 90, 44],
    [450, 700, 440, 420, 26],
  ])
    for (let i = 0; i < cuantos; i++) {
      g.fillStyle = ['#ffd3e6', '#ff8fbd', '#fff'][i % 3];
      g.beginPath();
      g.ellipse(
        x + (r() * 2 - 1) * dx,
        y + (r() * 2 - 1) * dy,
        7 + r() * 13,
        6 + r() * 7,
        r() * 3,
        0,
        7,
      );
      g.fill();
    }
  return { fuente: c, ancho: W, alto: H, nombre: 'torii', cerrar() {} };
}
