// Lo que la persona elige en la página, hasta lo que recibe el motor. Sin navegador.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { buildSync } = require('esbuild');
const contents = `export { interpretar } from './src/interfaz/ajustes'; export { medir } from './src/exportar/medidas'; export * from './src/pro/proyecto';`;
const dir = fs.mkdtempSync(`${tmpdir()}/asciiw-ajustes-`);
buildSync({
  stdin: { contents, resolveDir: `${__dirname}/..` },
  bundle: true,
  format: 'cjs',
  outfile: `${dir}/editor.cjs`,
});
const { interpretar, medir, nuevo, dividir, ordenar, pose, ganancia } = require(`${dir}/editor.cjs`);
fs.rmSync(dir, { recursive: true });

const textos = {
  columnas: '80', juego: '01', propios: 'ANIME', color: '0', tinte: '#ff4d6d', tinte2: '#2d1b9e', viveza: '100',
  brillo: '120', contraste: '110', lluvia: '7', intensidad: '65', segundos: '5', resolucion: '720',
};
const { estilo, ...resto } = interpretar(textos);
assert.deepEqual(resto, { columnas: 80, caracteres: '01', segundos: 5, resolucion: 720 });
assert.deepEqual(estilo, {
  efecto: 7, intensidad: 0.65, brillo: 1.2, contraste: 1.1, viveza: 1, tinta: '#ff4d6d', unColor: false, paleta: undefined,
});
assert.equal(interpretar({ ...textos, juego: '' }).caracteres, 'ANIME');

const conColor = (color) => {
  const { unColor, paleta } = interpretar({ ...textos, color }).estilo;
  return [unColor, paleta];
};
assert.deepEqual(conColor('1'), [true, undefined]);
assert.deepEqual(conColor('2'), [true, ['#2d1b9e', '#ff4d6d']], 'La tinta de las sombras va primero');
assert.deepEqual(conColor('13'), [false, ['#3d1a78', '#b0325f', '#ff7a3c', '#ffe08a']]);

const foto = { ancho: 200, alto: 300, columnas: 420, resolucion: 0, limiteVideo: 1440, maximo: 16384 };
assert.deepEqual(medir(foto), { imagen: [4200, 6300], video: [1440, 2160], columnasVideo: 360 });
// Con pocas letras, la foto las hace más grandes en vez de quedarse en 4K. Apaisada también.
assert.deepEqual(medir({ ...foto, columnas: 40 }).imagen, [3200, 4800]);
assert.deepEqual(medir({ ...foto, ancho: 300, alto: 200, columnas: 110 }).imagen, [4180, 2793]);
assert.deepEqual(medir({ ...foto, resolucion: 720 }), { imagen: [720, 1080], video: [720, 1080], columnasVideo: 180 });
const densa = { ...foto, columnas: 840 };
assert.deepEqual(medir(densa).imagen, [3360, 5040]);
assert.equal(medir({ ...densa, ancho: 1920, alto: 1080, resolucion: 2160 }).columnasVideo, 840);
assert.equal(medir({ ...foto, columnas: 40 }).columnasVideo, 40);

const a = nuevo('Video', interpretar(textos), 0);
a.cuadros = 120;
a.velocidad = 2;
a.claves = [{ i: 100, x: 100, y: 50, escala: 200, opacidad: 0 }];
const b = dividir(a, 60);
assert.equal(b.desde, 4);
assert.equal(pose(a, 30).escala, 130);
assert.equal(pose(b, 10).escala, 170);
assert.equal(ordenar([a, b]), 120);
b.transicion = 'Fundido';
assert.equal(ordenar([a, b]), 105);
assert.equal(b.inicio, 45);
assert.equal(ganancia(a, 1.75) + ganancia(b, 0.25), 1);
assert.throws(() => dividir(a, 0));
