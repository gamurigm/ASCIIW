export const FPS = 30;

/** Primer códec que el dispositivo acepta para esa medida. */
export async function elegirCodec(base: Omit<VideoEncoderConfig, 'codec'>) {
  const h264 = ['avc1.640033', 'avc1.4d0033', 'avc1.420033', 'avc1.640028', 'avc1.42e028'].map(
    (codec) => ({ codec, avc: { format: 'avc' as const } }),
  );
  // En computadoras, por software: con el chip de video, Windows devuelve cuadros con zonas negras si está cargado,
  // y macOS crea videos dañados con mucha calidad.
  const seguros =
    /Windows|Chrome/.test(navigator.userAgent) && !navigator.userAgent.includes('Android')
      ? h264.map((c) => ({ ...c, hardwareAcceleration: 'prefer-software' as const }))
      : [];
  for (const c of [...seguros, ...h264, { codec: 'vp09.00.51.08' }]) {
    const config: VideoEncoderConfig = { ...base, ...c };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config;
  }
  throw new Error('Este dispositivo no crea video a esa resolución. Elige una menor.');
}

/** Por encima de este tamaño el dispositivo no usa su chip de video: crea lento y reproduce a tirones. */
export async function resolucionFluida() {
  for (const r of [2160, 1440, 1080]) {
    const d = await navigator.mediaCapabilities.decodingInfo({
      type: 'file',
      video: {
        contentType: 'video/mp4; codecs="avc1.640033"',
        width: (r * 16) / 9,
        height: r,
        bitrate: 3e7,
        framerate: FPS,
      },
    });
    if (d.powerEfficient) return r;
  }
  return 0;
}
