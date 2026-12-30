interface Window {
  Android?: {
    abrir(nombre: string, tipo: string): boolean;
    escribir(base64: string): boolean;
    cerrar(bien: boolean): boolean;
    trabajo(avance: number): void;
    copiar(texto: string): void;
    avisos(): void;
  };
  claude?: { use(nombre: 'downloads'): Promise<Descargas | null> };
  Mp4Muxer?: {
    ArrayBufferTarget: new () => { buffer: ArrayBuffer };
    Muxer: new (options: {
      target: { buffer: ArrayBuffer };
      fastStart: 'in-memory';
      video: { codec: 'avc' | 'vp9'; width: number; height: number; frameRate: number };
    }) => {
      addVideoChunk(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata): void;
      finalize(): void;
    };
  };
}
interface Descargas {
  save(archivo: { filename: string; data: Blob }): Promise<void>;
}
declare module '*.wasm' {
  const datos: Uint8Array<ArrayBuffer>;
  export default datos;
}
