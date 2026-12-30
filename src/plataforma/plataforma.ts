/** Lo que cambia según dónde corre el editor: la app de Android, un artefacto de Claude o un navegador. */
export interface Plataforma {
  disponible(): boolean;
  /** Entrega el archivo a la persona y devuelve el mensaje que se le muestra. */
  guardar(archivo: string, blob: Blob): Promise<string>;
  copiar(texto: string): Promise<void>;
  /** 0 empieza, hasta 100 avanza y -1 termina. */
  trabajo(avance: number): void;
  /** Pide permiso para avisar cuando el archivo esté listo. */
  avisos(): void;
  /** Qué puede hacer la persona mientras se crea un video. */
  espera: string;
}
