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
}
interface Descargas {
  save(archivo: { filename: string; data: Blob }): Promise<void>;
}
declare module '*.wasm' {
  const datos: Uint8Array<ArrayBuffer>;
  export default datos;
}
