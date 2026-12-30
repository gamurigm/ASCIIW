"""Convierte medios locales a ASCII en color con FFmpeg y el motor de ascii.cpp."""

import argparse
import json
import subprocess as sp
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

MOTOR = Path(__file__).resolve().parents[1] / "ascii.exe"
FFMPEG = ["ffmpeg", "-nostdin", "-v", "error", "-xerror"]
FPS = 30
RESOLUCIONES = 720, 1080, 1440, 2160


def analizar(archivo):
    # Dos cuadros distinguen incluso GIF y WebP animados sin recorrer todo el video.
    datos = json.loads(sp.check_output([
        "ffprobe", "-v", "error", "-select_streams", "V:0", "-read_intervals", "%+#2",
        "-show_entries", "frame=width,height,sample_aspect_ratio:frame_side_data=rotation:stream=nb_frames",
        "-of", "json", archivo,
    ]))
    cuadros = datos.get("frames", [])
    if not cuadros:
        raise ValueError("No se encontró una imagen o pista de video legible.")
    foto = len(cuadros) == 1 and datos["streams"][0].get("nb_frames", "1") == "1"
    cuadro = cuadros[0]
    ancho, alto = cuadro["width"], cuadro["height"]
    num, den = map(int, cuadro.get("sample_aspect_ratio", "1:1").split(":"))
    if num > 0 and den > 0:
        ancho *= num / den
    # El decodificador de FFmpeg ya aplica la rotación de cámara.
    if any(lado.get("rotation", 0) % 180 == 90 for lado in cuadro.get("side_data_list", [])):
        ancho, alto = alto, ancho
    return ancho, alto, foto


def dimensiones(ancho, alto, columnas, foto, animar, resolucion):
    fina = foto and columnas is None and resolucion is None
    if fina:
        # La cuadrícula más fina que admite el motor.
        filas_por_columna = alto / ancho * 12 / 18
        nx = max(1, int(min(640, 640 / filas_por_columna, (119000 / filas_por_columna) ** 0.5)))
        ny = min(640, max(1, round(nx * filas_por_columna)))
        if not animar:
            return nx * 12, ny * 18, nx, ny  # Sin reescalar las letras de 12x18.
    largo, corto = max(ancho, alto), min(ancho, alto)
    escala = min(3840 / largo, 2160 / corto, max(1, (3840 if foto else 1920) / largo))
    if resolucion is not None:
        escala = min(resolucion * 16 / 9 / largo, resolucion / corto)
    # H.264 con muestreo 4:2:0 necesita dimensiones pares.
    w, h = (max(2, 2 * round(n * escala / 2)) for n in (ancho, alto))
    if fina:
        return w, h, nx, ny
    if columnas is None:
        # Con menos de unos 7 píxeles de ancho las letras dejan de leerse.
        letra = 10.8 if resolucion is None else 7.2
        nx, ny = max(1, round(w / letra)), max(1, round(h / letra / 1.5))
    else:
        nx, ny = columnas, max(1, round(columnas * h / w * 12 / 18))
    if not 1 <= nx <= 640 or ny > 640 or nx * ny > 120000:
        raise ValueError("La cuadrícula no cabe. Usa menos columnas o deja el tamaño automático.")
    return w, h, nx, ny


def procesar(entrada, motor, salida):
    # Cerrar las copias de las tuberías permite terminar si falla una etapa posterior.
    with (
        sp.Popen(entrada, stdout=sp.PIPE) as lector,
        sp.Popen(motor, stdin=lector.stdout, stdout=sp.PIPE) as dibujo,
    ):
        assert lector.stdout is not None and dibujo.stdout is not None
        lector.stdout.close()
        with dibujo.stdout:
            sp.run(salida, stdin=dibujo.stdout, check=True)
        if dibujo.wait() or lector.wait():
            raise ValueError("La conversión se interrumpió. No se guardó una salida parcial.")


def convertir(archivo, animar, segundos, columnas, resolucion):
    archivo = archivo.resolve(strict=True)
    if not archivo.is_file():
        raise ValueError("Indica un archivo de imagen o video.")
    if not MOTOR.is_file():
        raise ValueError("Falta ascii.exe. Ejecuta compilar.cmd primero.")
    ancho, alto, foto = analizar(archivo)
    estatica = foto and not animar
    w, h, nx, ny = dimensiones(ancho, alto, columnas, foto, animar, resolucion)
    repeticiones = segundos * FPS if animar else 1
    extensiones = (".png", ".txt") if estatica else (".mp4",)
    nombres = [archivo.with_name(archivo.stem + "_ascii" + ext) for ext in extensiones]
    for destino in nombres:
        if destino.exists():
            raise ValueError(f"Ya existe {destino}. Renómbralo antes de continuar.")

    # Un punto por carácter. El motor dibuja cada uno en 12x18 píxeles.
    filtro = ("" if foto else f"fps={FPS}:eof_action=pass,") + f"scale={nx}:{ny}:flags=area"
    # Lo transparente se dibuja sobre negro. Sin esto aparece el color oculto del archivo.
    filtro += ",format=gbrap,premultiply=inplace=1"
    entrada = [*FFMPEG, "-i", archivo, "-map", "0:V:0", "-an", "-vf", filtro]
    if foto:
        entrada += ["-frames:v", "1"]
    entrada += ["-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"]
    motor = [MOTOR, "--frames", str(nx), str(ny), str(repeticiones if foto else 0)]
    salida = [*FFMPEG, "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
              "-s", f"{nx*12}x{ny*18}", "-r", str(FPS), "-i", "pipe:0", "-an"]
    escala = f"scale={w}:{h}:flags=lanczos"
    if estatica:
        salida += ["-vf", escala + ",setsar=1", "-frames:v", "1", "-update", "1"]
    else:
        salida += ["-stats", "-vf", escala + ":out_color_matrix=bt709,setsar=1",
                   "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                   "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    print(f"{archivo.name} -> {w}x{h} ({nx} columnas x {ny} filas)", flush=True)
    with TemporaryDirectory(dir=archivo.parent, prefix=".ascii-") as carpeta:
        temporales = [Path(carpeta) / destino.name for destino in nombres]
        if estatica:
            motor.append(temporales[1])
        procesar(entrada, motor, [*salida, temporales[0]])
        for temporal, destino in zip(temporales, nombres):
            temporal.rename(destino)
            print(f"Listo: {destino}")


def preguntar_resolucion():
    print("Resolución: 720, 1080, 1440 (celular) o 2160 (4K). Enter = automática, la más fina.")
    while True:
        try:
            respuesta = input("> ").strip()
        except EOFError:
            return None
        if not respuesta:
            return None
        if respuesta in map(str, RESOLUCIONES):
            return int(respuesta)
        print("Escribe 720, 1080, 1440 o 2160, o pulsa Enter.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archivo", type=Path, help="Foto o video local")
    cli.add_argument("--animar", action="store_true", help="Crear un MP4 a partir de una foto")
    cli.add_argument("--segundos", type=int, default=10, help="Duración de la foto animada (1 a 600)")
    cli.add_argument("--columnas", type=int, help="Menos columnas dan letras más grandes")
    cli.add_argument("--resolucion", type=int, choices=RESOLUCIONES,
                     help="Píxeles del lado corto. 1440 va bien en celulares")
    args = cli.parse_args()
    if not 1 <= args.segundos <= 600:
        cli.error("La duración debe estar entre 1 y 600 segundos.")
    # Quien arrastra un archivo no puede escribir opciones.
    if args.resolucion is None and args.columnas is None and sys.stdin.isatty():
        args.resolucion = preguntar_resolucion()
    try:
        convertir(args.archivo, args.animar, args.segundos, args.columnas, args.resolucion)
    except sp.CalledProcessError:
        cli.exit(1, "Error: FFmpeg no pudo procesar el archivo. El motivo aparece arriba.\n")
    except (OSError, ValueError) as error:
        cli.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
