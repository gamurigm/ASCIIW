import {
  ALL_FORMATS,
  AudioBufferSink,
  AudioBufferSource,
  BlobSource,
  Input,
  canEncodeAudio,
  type Output,
  type WrappedAudioBuffer,
} from 'mediabunny';
import { FPS } from '../exportar/codec';
import { fin, ganancia, type Clip } from './proyecto';

const hz = 48000;
const porCuadro = hz / FPS;
export function mezclador(clips: Clip[], total: number) {
  const entradas: Input[] = [];
  async function preparar(salida: Output) {
    const pistas: {
      c: Clip;
      lector: AsyncGenerator<WrappedAudioBuffer, void>;
      actual?: WrappedAudioBuffer;
      terminado?: boolean;
    }[] = [];
    for (const c of clips) {
      if (!c.archivo || !c.volumen || c.archivo.type.startsWith('image/')) continue;
      const input = new Input({ source: new BlobSource(c.archivo), formats: ALL_FORMATS });
      entradas.push(input);
      const track = await input.getPrimaryAudioTrack();
      if (!track && c.pista !== 'Audio') continue;
      if (!track || !(await track.canDecode()))
        throw new Error(
          'No se puede leer el audio de ' + c.archivo.name + '. Silencia el clip o cambia el archivo.',
        );
      pistas.push({
        c,
        lector: new AudioBufferSink(track).buffers(c.desde, c.desde + (c.cuadros * c.velocidad) / FPS),
      });
    }
    if (!pistas.length) return;
    const opciones = { sampleRate: hz, numberOfChannels: 2, bitrate: 160000 };
    const codec = (await canEncodeAudio('aac', opciones)) ? 'aac' : 'opus';
    if (!(await canEncodeAudio(codec, opciones)))
      throw new Error('Este dispositivo no puede codificar la mezcla. Elige exportar sin audio.');
    const fuente = new AudioBufferSource({ codec, bitrate: opciones.bitrate });
    salida.addAudioTrack(fuente, { maximumPacketCount: Math.ceil((total / FPS) * 100) + 20 });
    let inicio = 0;
    // Mezclar por bloques evita cargar la pista completa en la memoria del teléfono.
    return async (hasta: number) => {
      const limite = Math.round(hasta * hz);
      if (limite - inicio < 4800 && limite < total * porCuadro) return;
      const mezcla = new AudioBuffer({ numberOfChannels: 2, length: limite - inicio, sampleRate: hz });
      const canales = [mezcla.getChannelData(0), mezcla.getChannelData(1)];
      for (const p of pistas) {
        const { c } = p;
        const base = c.inicio * porCuadro;
        let n = Math.max(inicio, base);
        const tope = Math.min(limite, fin(c) * porCuadro);
        while (n < tope && !p.terminado) {
          if (!p.actual) {
            const r = await p.lector.next();
            if (r.done) {
              p.terminado = true;
              break;
            }
            p.actual = r.value;
          }
          const { buffer, timestamp } = p.actual;
          const l = buffer.getChannelData(0),
            r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l;
          const paso = (buffer.sampleRate * c.velocidad) / hz;
          const origen = (c.desde - timestamp) * buffer.sampleRate;
          for (; n < tope; n++) {
            const pos = origen + (n - base) * paso;
            if (pos >= buffer.length) {
              p.actual = undefined;
              break;
            }
            if (pos < 0) continue;
            const j = Math.floor(pos),
              k = Math.min(j + 1, l.length - 1),
              f = pos - j;
            const g = ganancia(c, (n - base) / hz);
            canales[0][n - inicio] += (l[j] + (l[k] - l[j]) * f) * g;
            canales[1][n - inicio] += (r[j] + (r[k] - r[j]) * f) * g;
          }
        }
      }
      for (const canal of canales)
        for (let i = 0; i < canal.length; i++) canal[i] = Math.max(-1, Math.min(1, canal[i]));
      await fuente.add(mezcla);
      inicio = limite;
      if (limite === total * porCuadro) fuente.close();
    };
  }
  return { preparar, cerrar: () => entradas.forEach((e) => e.dispose()) };
}
